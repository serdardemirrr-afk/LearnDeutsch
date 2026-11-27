// UC-02, UC-03 | KR-03, KR-04, KR-05, KR-06: Makale detay ve test gorunum modeli

namespace GermanReadingQuiz.Models.ViewModels;

public class ArticleDetailViewModel
{
    public int Id { get; set; }
    public string Level { get; set; } = string.Empty;
    public string Topic { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public int WordCount { get; set; }
    public DateTime CreatedAtUtc { get; set; }

    public IReadOnlyList<string> Paragraphs =>
        Content.Split(["\r\n\r\n", "\n\n"], StringSplitOptions.RemoveEmptyEntries)
               .Select(p => p.Trim())
               .Where(p => p.Length > 0)
               .ToList();

    public List<QuestionItemViewModel> Questions { get; set; } = new();

    public bool IsEvaluated { get; set; }
    public int Score { get; set; }
    public int TotalQuestions => Questions.Count;
    public string? ValidationErrorMessage { get; set; }
}

public class DetailPostModel
{
    public Dictionary<int, int?> Answers { get; set; } = new();
}
