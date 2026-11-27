// UC-05 | KR-10, KR-11, KR-12, KR-14: IHttpClientFactory tabanli Gemini REST API istemcisi, dogrulama, retry ve sik karistirma

using System.Diagnostics;
using System.Net;
using System.Text;
using System.Text.Json;
using GermanReadingQuiz.Models.Entities;

namespace GermanReadingQuiz.Services;

public sealed class GeminiArticleGenerationService : IArticleGenerationService
{
    private const string SystemInstructionText = """
        Sen Türk öğrencilere Almanca öğreten uzman bir dil eğitmeni ve ölçme-değerlendirme uzmanısın.
        Görevin, verilen CEFR seviyesine (A1, A2, B1, B2 veya C1), konuya ve hedef kelime sayısına uygun özgün bir Almanca okuma parçası ve bu parçaya dayalı tam 5 adet çoktan seçmeli soru üretmektir.

        Kesin Kurallar:
        1. Makale başlığı (title) ve metni (content) tamamen doğal, dilbilgisi açısından kusursuz Almanca olmalıdır. Metni okunaklı olması için paragraflara ayır. Kelime sayısı istenen yaklaşık hedefe yakın olmalıdır.
        2. Tam olarak 5 soru üretmelisin:
           - İlk 2 sorunun "type" alanı "grammar" olmalıdır (makalede geçen dilbilgisi yapıları, artikel, fiil çekimi, edat veya zamanlar üzerine).
           - Son 3 sorunun "type" alanı "reading" olmalıdır (doğrudan okuduğunu anlama, çıkarım veya ana fikir üzerine).
        3. Her sorunun soru metni (text) ve 4 şıkkı (options) Almanca olmalıdır.
        4. "options" dizisi tam olarak 4 adet birbirinden tamamen farklı şık içermelidir.
        5. "correctIndex" alanı 0, 1, 2 veya 3 tam sayılarından biri olmalıdır.
        6. Her sorunun "explanation" alanı, doğru cevabın neden doğru olduğunu Türk bir öğrenciye net ve öğretici şekilde açıklayan TÜRKÇE bir metin olmalıdır.
        7. Yanıtı yalnızca tanımlanan JSON şemasına uygun olarak üret; markdown kod bloğu veya ek açıklama ekleme.
        """;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<GeminiArticleGenerationService> _logger;

    public GeminiArticleGenerationService(
        IHttpClientFactory httpClientFactory,
        IConfiguration configuration,
        ILogger<GeminiArticleGenerationService> logger)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task<ArticleGenerationResult> GenerateAsync(
        string level,
        string topic,
        int targetWordCount,
        CancellationToken cancellationToken = default)
    {
        var apiKey = _configuration["GEMINI_API_KEY"]?.Trim();
        if (string.IsNullOrWhiteSpace(apiKey))
        {
            _logger.LogWarning("Event=GeminiCall Outcome=MissingApiKey");
            return ArticleGenerationResult.Fail(
                "Yapay zekâ API anahtarı yapılandırılmamış. Lütfen sistem yöneticisi ayarlarını kontrol edin.");
        }

        var model = _configuration["Gemini:Model"]?.Trim();
        if (string.IsNullOrWhiteSpace(model))
        {
            model = "gemini-4-hydrogen";
        }

        var baseUrl = _configuration["Gemini:BaseUrl"]?.TrimEnd('/');
        if (string.IsNullOrWhiteSpace(baseUrl))
        {
            baseUrl = "https://generativelanguage.googleapis.com/v1beta";
        }

        var timeoutSeconds = _configuration.GetValue<int?>("Gemini:TimeoutSeconds") ?? 45;
        if (timeoutSeconds <= 0) timeoutSeconds = 45;

        var endpoint = $"{baseUrl}/models/{model}:generateContent";
        var requestPayload = BuildRequestPayload(level, topic, targetWordCount);
        var serializedPayload = JsonSerializer.Serialize(requestPayload);

        for (var attempt = 1; attempt <= 2; attempt++)
        {
            var sw = Stopwatch.StartNew();
            try
            {
                using var httpClient = _httpClientFactory.CreateClient("GeminiClient");
                httpClient.Timeout = TimeSpan.FromSeconds(timeoutSeconds);

                using var httpRequest = new HttpRequestMessage(HttpMethod.Post, endpoint);
                httpRequest.Headers.TryAddWithoutValidation("x-goog-api-key", apiKey);
                httpRequest.Content = new StringContent(serializedPayload, Encoding.UTF8, "application/json");

                using var response = await httpClient.SendAsync(httpRequest, cancellationToken);
                var statusCode = (int)response.StatusCode;

                if (response.StatusCode == HttpStatusCode.TooManyRequests)
                {
                    sw.Stop();
                    _logger.LogWarning(
                        "Event=GeminiCall Attempt={Attempt} ElapsedMs={ElapsedMs} HttpStatus={HttpStatus} Outcome=RateLimit",
                        attempt, sw.ElapsedMilliseconds, statusCode);
                    return ArticleGenerationResult.Fail(
                        "Yapay zekâ servisi istek kotası doldu (429). Lütfen kısa bir süre bekleyip tekrar deneyin.");
                }

                if (!response.IsSuccessStatusCode)
                {
                    sw.Stop();
                    _logger.LogWarning(
                        "Event=GeminiCall Attempt={Attempt} ElapsedMs={ElapsedMs} HttpStatus={HttpStatus} Outcome=ApiError",
                        attempt, sw.ElapsedMilliseconds, statusCode);
                    return ArticleGenerationResult.Fail(
                        "Yapay zekâ servisiyle iletişim kurulurken bir hata oluştu. Lütfen daha sonra tekrar deneyin.");
                }

                var rawBody = await response.Content.ReadAsStringAsync(cancellationToken);
                var geminiResponse = JsonSerializer.Deserialize<GeminiGenerateResponseDto>(rawBody, JsonOptions);
                var candidate = geminiResponse?.Candidates?.FirstOrDefault();

                if (candidate is null ||
                    string.Equals(candidate.FinishReason, "SAFETY", StringComparison.OrdinalIgnoreCase))
                {
                    sw.Stop();
                    _logger.LogWarning(
                        "Event=GeminiCall Attempt={Attempt} ElapsedMs={ElapsedMs} HttpStatus={HttpStatus} Outcome=SafetyBlock",
                        attempt, sw.ElapsedMilliseconds, statusCode);
                    return ArticleGenerationResult.Fail(
                        "Girilen konu güvenlik filtrelerine takıldığı için içerik üretilemedi. Lütfen farklı bir konu deneyin.");
                }

                var jsonText = candidate.Content?.Parts?.FirstOrDefault()?.Text?.Trim();
                if (string.IsNullOrWhiteSpace(jsonText))
                {
                    sw.Stop();
                    _logger.LogWarning(
                        "Event=GeminiCall Attempt={Attempt} ElapsedMs={ElapsedMs} HttpStatus={HttpStatus} Outcome=ValidationFailed Reason=EmptyText",
                        attempt, sw.ElapsedMilliseconds, statusCode);
                    if (attempt == 1) continue;
                    return ArticleGenerationResult.Fail(
                        "Yapay zekâ beklenen formatta geçerli soru seti üretemedi. Lütfen tekrar deneyin.");
                }

                GeneratedArticleJsonDto? generatedDto;
                try
                {
                    generatedDto = JsonSerializer.Deserialize<GeneratedArticleJsonDto>(jsonText, JsonOptions);
                }
                catch (JsonException)
                {
                    sw.Stop();
                    _logger.LogWarning(
                        "Event=GeminiCall Attempt={Attempt} ElapsedMs={ElapsedMs} HttpStatus={HttpStatus} Outcome=ValidationFailed Reason=InvalidJson",
                        attempt, sw.ElapsedMilliseconds, statusCode);
                    if (attempt == 1) continue;
                    return ArticleGenerationResult.Fail(
                        "Yapay zekâ beklenen formatta geçerli soru seti üretemedi. Lütfen tekrar deneyin.");
                }

                if (!TryValidateAndBuildEntity(generatedDto, level, topic, out var article, out var validationReason))
                {
                    sw.Stop();
                    _logger.LogWarning(
                        "Event=GeminiCall Attempt={Attempt} ElapsedMs={ElapsedMs} HttpStatus={HttpStatus} Outcome=ValidationFailed Reason={Reason}",
                        attempt, sw.ElapsedMilliseconds, statusCode, validationReason);
                    if (attempt == 1) continue;
                    return ArticleGenerationResult.Fail(
                        "Yapay zekâ beklenen formatta geçerli soru seti üretemedi. Lütfen tekrar deneyin.");
                }

                sw.Stop();
                _logger.LogInformation(
                    "Event=GeminiCall Attempt={Attempt} ElapsedMs={ElapsedMs} HttpStatus={HttpStatus} Outcome=Success",
                    attempt, sw.ElapsedMilliseconds, statusCode);

                return ArticleGenerationResult.Ok(article!);
            }
            catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
            {
                sw.Stop();
                _logger.LogWarning(
                    "Event=GeminiCall Attempt={Attempt} ElapsedMs={ElapsedMs} Outcome=Timeout",
                    attempt, sw.ElapsedMilliseconds);
                return ArticleGenerationResult.Fail(
                    "Yapay zekâ servisi belirlenen süre içinde yanıt vermedi (Zaman aşımı). Lütfen tekrar deneyin.");
            }
            catch (HttpRequestException)
            {
                sw.Stop();
                _logger.LogError(
                    "Event=GeminiCall Attempt={Attempt} ElapsedMs={ElapsedMs} Outcome=ApiError",
                    attempt, sw.ElapsedMilliseconds);
                return ArticleGenerationResult.Fail(
                    "Yapay zekâ servisiyle iletişim kurulurken bir hata oluştu. Lütfen daha sonra tekrar deneyin.");
            }
        }

        return ArticleGenerationResult.Fail(
            "Yapay zekâ beklenen formatta geçerli soru seti üretemedi. Lütfen tekrar deneyin.");
    }

    private static GeminiGenerateRequestDto BuildRequestPayload(string level, string topic, int targetWordCount)
    {
        return new GeminiGenerateRequestDto
        {
            SystemInstruction = new GeminiContentDto
            {
                Parts = [new GeminiPartDto { Text = SystemInstructionText }]
            },
            Contents =
            [
                new GeminiContentDto
                {
                    Role = "user",
                    Parts =
                    [
                        new GeminiPartDto
                        {
                            Text = $"CEFR Seviyesi: {level}\nKonu: {topic}\nYaklaşık Kelime Sayısı: {targetWordCount}"
                        }
                    ]
                }
            ],
            GenerationConfig = new GeminiGenerationConfigDto
            {
                Temperature = 0.7,
                ResponseMimeType = "application/json",
                ResponseSchema = new
                {
                    type = "OBJECT",
                    properties = new
                    {
                        title = new { type = "STRING" },
                        content = new { type = "STRING" },
                        questions = new
                        {
                            type = "ARRAY",
                            items = new
                            {
                                type = "OBJECT",
                                properties = new
                                {
                                    type = new
                                    {
                                        type = "STRING",
                                        @enum = new[] { "grammar", "reading" }
                                    },
                                    text = new { type = "STRING" },
                                    options = new
                                    {
                                        type = "ARRAY",
                                        items = new { type = "STRING" }
                                    },
                                    correctIndex = new { type = "INTEGER" },
                                    explanation = new { type = "STRING" }
                                },
                                required = new[] { "type", "text", "options", "correctIndex", "explanation" }
                            }
                        }
                    },
                    required = new[] { "title", "content", "questions" }
                }
            }
        };
    }

    private static bool TryValidateAndBuildEntity(
        GeneratedArticleJsonDto? dto,
        string level,
        string topic,
        out Article? article,
        out string reason)
    {
        article = null;
        reason = string.Empty;

        if (dto is null)
        {
            reason = "NullDto";
            return false;
        }

        var title = dto.Title?.Trim();
        var content = dto.Content?.Trim();
        if (string.IsNullOrWhiteSpace(title) || string.IsNullOrWhiteSpace(content))
        {
            reason = "EmptyTitleOrContent";
            return false;
        }

        if (dto.Questions is null || dto.Questions.Count != 5)
        {
            reason = "InvalidQuestionCount";
            return false;
        }

        var grammarCount = dto.Questions.Count(q => string.Equals(q.Type?.Trim(), "grammar", StringComparison.OrdinalIgnoreCase));
        var readingCount = dto.Questions.Count(q => string.Equals(q.Type?.Trim(), "reading", StringComparison.OrdinalIgnoreCase));
        if (grammarCount != 2 || readingCount != 3)
        {
            reason = "InvalidQuestionDistribution";
            return false;
        }

        var orderedQuestions = dto.Questions
            .OrderBy(q => string.Equals(q.Type?.Trim(), "grammar", StringComparison.OrdinalIgnoreCase) ? 0 : 1)
            .ToList();

        var builtQuestions = new List<Question>(5);
        for (var i = 0; i < orderedQuestions.Count; i++)
        {
            var q = orderedQuestions[i];
            var qType = q.Type!.Trim().ToLowerInvariant();
            var qText = q.Text?.Trim();
            var explanation = q.Explanation?.Trim();

            if (string.IsNullOrWhiteSpace(qText) || string.IsNullOrWhiteSpace(explanation))
            {
                reason = "EmptyQuestionOrExplanation";
                return false;
            }

            if (q.Options is null || q.Options.Count != 4)
            {
                reason = "InvalidOptionsCount";
                return false;
            }

            var trimmedOptions = q.Options.Select(o => o?.Trim() ?? string.Empty).ToArray();
            if (trimmedOptions.Any(string.IsNullOrWhiteSpace))
            {
                reason = "EmptyOption";
                return false;
            }

            if (trimmedOptions.Distinct(StringComparer.OrdinalIgnoreCase).Count() != 4)
            {
                reason = "DuplicateOptions";
                return false;
            }

            if (!q.CorrectIndex.HasValue || q.CorrectIndex.Value < 0 || q.CorrectIndex.Value > 3)
            {
                reason = "InvalidCorrectIndex";
                return false;
            }

            // Sunucu tarafinda Fisher-Yates karistirmasi
            var correctText = trimmedOptions[q.CorrectIndex.Value];
            for (var idx = trimmedOptions.Length - 1; idx > 0; idx--)
            {
                var swapIdx = Random.Shared.Next(idx + 1);
                (trimmedOptions[idx], trimmedOptions[swapIdx]) = (trimmedOptions[swapIdx], trimmedOptions[idx]);
            }

            var newCorrectIndex = Array.IndexOf(trimmedOptions, correctText);
            if (newCorrectIndex < 0)
            {
                reason = "ShuffleFailed";
                return false;
            }

            builtQuestions.Add(new Question
            {
                DisplayOrder = i + 1,
                QuestionType = qType,
                QuestionText = qText.Length > 500 ? qText[..500] : qText,
                OptionA = trimmedOptions[0].Length > 300 ? trimmedOptions[0][..300] : trimmedOptions[0],
                OptionB = trimmedOptions[1].Length > 300 ? trimmedOptions[1][..300] : trimmedOptions[1],
                OptionC = trimmedOptions[2].Length > 300 ? trimmedOptions[2][..300] : trimmedOptions[2],
                OptionD = trimmedOptions[3].Length > 300 ? trimmedOptions[3][..300] : trimmedOptions[3],
                CorrectIndex = newCorrectIndex,
                ExplanationTr = explanation.Length > 1000 ? explanation[..1000] : explanation
            });
        }

        var actualWordCount = content.Split([' ', '\r', '\n', '\t'], StringSplitOptions.RemoveEmptyEntries).Length;

        article = new Article
        {
            Level = level,
            Topic = topic.Length > 100 ? topic[..100] : topic,
            Title = title.Length > 200 ? title[..200] : title,
            Content = content,
            WordCount = Math.Max(1, actualWordCount),
            CreatedAtUtc = DateTime.UtcNow,
            Questions = builtQuestions
        };

        return true;
    }
}
