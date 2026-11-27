// UC-01 | KR-01, KR-02: Seviyeye gore makale listeleme gorunum modeli

namespace GermanReadingQuiz.Models.ViewModels;

public class ArticleListViewModel
{
    public static readonly IReadOnlyList<string> ValidLevels = ["A1", "A2", "B1", "B2", "C1"];

    public string SelectedLevel { get; set; } = "A1";
    public IReadOnlyList<ArticleListItemViewModel> Articles { get; set; } = Array.Empty<ArticleListItemViewModel>();
}

public class ArticleListItemViewModel
{
    public int Id { get; set; }
    public string Level { get; set; } = string.Empty;
    public string Topic { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public int WordCount { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}
