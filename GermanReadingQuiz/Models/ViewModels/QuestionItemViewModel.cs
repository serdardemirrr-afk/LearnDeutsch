// UC-02, UC-03 | KR-05, KR-06: Test sorusu gorunum modeli

namespace GermanReadingQuiz.Models.ViewModels;

public class QuestionItemViewModel
{
    public int QuestionId { get; set; }
    public int DisplayOrder { get; set; }
    public string QuestionType { get; set; } = "reading";
    public string QuestionText { get; set; } = string.Empty;
    public IReadOnlyList<string> Options { get; set; } = Array.Empty<string>();
    public int? SelectedIndex { get; set; }
    public int? CorrectIndex { get; set; }
    public string? ExplanationTr { get; set; }
    public bool IsMissing { get; set; }
    public bool? IsCorrect =>
        SelectedIndex.HasValue && CorrectIndex.HasValue
            ? SelectedIndex.Value == CorrectIndex.Value
            : null;
}
