// UC-02, UC-03, UC-05 | KR-05, KR-10: Soru varlik sinifi

using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace GermanReadingQuiz.Models.Entities;

[Table("Questions")]
public class Question
{
    [Key]
    public int Id { get; set; }

    public int ArticleId { get; set; }

    public int DisplayOrder { get; set; }

    [Required]
    [MaxLength(20)]
    public string QuestionType { get; set; } = "reading";

    [Required]
    [MaxLength(500)]
    public string QuestionText { get; set; } = string.Empty;

    [Required]
    [MaxLength(300)]
    public string OptionA { get; set; } = string.Empty;

    [Required]
    [MaxLength(300)]
    public string OptionB { get; set; } = string.Empty;

    [Required]
    [MaxLength(300)]
    public string OptionC { get; set; } = string.Empty;

    [Required]
    [MaxLength(300)]
    public string OptionD { get; set; } = string.Empty;

    public int CorrectIndex { get; set; }

    [Required]
    [MaxLength(1000)]
    public string ExplanationTr { get; set; } = string.Empty;

    [ForeignKey(nameof(ArticleId))]
    public Article Article { get; set; } = null!;
}
