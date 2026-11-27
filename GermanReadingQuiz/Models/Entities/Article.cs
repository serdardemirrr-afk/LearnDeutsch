// UC-01, UC-02, UC-05 | KR-01, KR-10: Makale varlik sinifi

using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace GermanReadingQuiz.Models.Entities;

[Table("Articles")]
public class Article
{
    [Key]
    public int Id { get; set; }

    [Required]
    [MaxLength(2)]
    public string Level { get; set; } = "A1";

    [Required]
    [MaxLength(100)]
    public string Topic { get; set; } = string.Empty;

    [Required]
    [MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [Required]
    public string Content { get; set; } = string.Empty;

    public int WordCount { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<Question> Questions { get; set; } = new List<Question>();
}
