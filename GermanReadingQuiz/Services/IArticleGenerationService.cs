// UC-05 | KR-10, KR-11, KR-12: Makale uretim servisi arayuzu ve sonuc modeli

using GermanReadingQuiz.Models.Entities;

namespace GermanReadingQuiz.Services;

public sealed class ArticleGenerationResult
{
    public bool Success { get; init; }
    public Article? Article { get; init; }
    public string? ErrorMessageTr { get; init; }

    public static ArticleGenerationResult Ok(Article article) => new()
    {
        Success = true,
        Article = article
    };

    public static ArticleGenerationResult Fail(string errorMessageTr) => new()
    {
        Success = false,
        ErrorMessageTr = errorMessageTr
    };
}

public interface IArticleGenerationService
{
    Task<ArticleGenerationResult> GenerateAsync(
        string level,
        string topic,
        int targetWordCount,
        CancellationToken cancellationToken = default);
}
