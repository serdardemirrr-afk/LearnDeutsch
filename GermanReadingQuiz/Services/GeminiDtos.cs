// UC-05 | KR-10, KR-11, KR-12: Gemini API istek ve yanit DTO siniflari

using System.Text.Json.Serialization;

namespace GermanReadingQuiz.Services;

public sealed class GeminiGenerateRequestDto
{
    [JsonPropertyName("systemInstruction")]
    public GeminiContentDto SystemInstruction { get; set; } = new();

    [JsonPropertyName("contents")]
    public List<GeminiContentDto> Contents { get; set; } = new();

    [JsonPropertyName("generationConfig")]
    public GeminiGenerationConfigDto GenerationConfig { get; set; } = new();
}

public sealed class GeminiContentDto
{
    [JsonPropertyName("role")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Role { get; set; }

    [JsonPropertyName("parts")]
    public List<GeminiPartDto> Parts { get; set; } = new();
}

public sealed class GeminiPartDto
{
    [JsonPropertyName("text")]
    public string Text { get; set; } = string.Empty;
}

public sealed class GeminiGenerationConfigDto
{
    [JsonPropertyName("temperature")]
    public double Temperature { get; set; } = 0.7;

    [JsonPropertyName("responseMimeType")]
    public string ResponseMimeType { get; set; } = "application/json";

    [JsonPropertyName("responseSchema")]
    public object ResponseSchema { get; set; } = new();
}

public sealed class GeminiGenerateResponseDto
{
    [JsonPropertyName("candidates")]
    public List<GeminiCandidateDto>? Candidates { get; set; }
}

public sealed class GeminiCandidateDto
{
    [JsonPropertyName("content")]
    public GeminiContentDto? Content { get; set; }

    [JsonPropertyName("finishReason")]
    public string? FinishReason { get; set; }
}

public sealed class GeneratedArticleJsonDto
{
    [JsonPropertyName("title")]
    public string? Title { get; set; }

    [JsonPropertyName("content")]
    public string? Content { get; set; }

    [JsonPropertyName("questions")]
    public List<GeneratedQuestionJsonDto>? Questions { get; set; }
}

public sealed class GeneratedQuestionJsonDto
{
    [JsonPropertyName("type")]
    public string? Type { get; set; }

    [JsonPropertyName("text")]
    public string? Text { get; set; }

    [JsonPropertyName("options")]
    public List<string>? Options { get; set; }

    [JsonPropertyName("correctIndex")]
    public int? CorrectIndex { get; set; }

    [JsonPropertyName("explanation")]
    public string? Explanation { get; set; }
}
