// UC-05 | KR-09, KR-10, KR-11, KR-12: Yapay zeka ile makale uretim formu gorunum modeli

using System.ComponentModel.DataAnnotations;

namespace GermanReadingQuiz.Models.ViewModels;

public class GenerateArticleViewModel
{
    [Required(ErrorMessage = "CEFR seviyesi seçilmelidir.")]
    [RegularExpression("^(A1|A2|B1|B2|C1)$", ErrorMessage = "Geçerli bir CEFR seviyesi seçin (A1–C1).")]
    [Display(Name = "CEFR Seviyesi")]
    public string Level { get; set; } = "A2";

    [Required(ErrorMessage = "Konu alanı zorunludur.")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "Konu alanı 3 ile 100 karakter arasında olmalıdır.")]
    [Display(Name = "Konu")]
    public string Topic { get; set; } = string.Empty;

    [Required(ErrorMessage = "Yaklaşık kelime sayısı zorunludur.")]
    [Range(50, 600, ErrorMessage = "Yaklaşık kelime sayısı 50 ile 600 arasında olmalıdır.")]
    [Display(Name = "Yaklaşık Kelime Sayısı")]
    public int TargetWordCount { get; set; } = 150;

    public string? ErrorMessage { get; set; }
    public string? SuccessMessage { get; set; }
    public int? CreatedArticleId { get; set; }
    public string? CreatedArticleTitle { get; set; }
}
