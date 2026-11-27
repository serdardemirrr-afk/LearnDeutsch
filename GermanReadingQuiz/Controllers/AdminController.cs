// UC-04, UC-05 | KR-07, KR-08, KR-09, KR-10, KR-11, KR-12, KR-13, KR-14: Admin giris, cikis ve AI icerik uretimi

using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using GermanReadingQuiz.Data;
using GermanReadingQuiz.Models.ViewModels;
using GermanReadingQuiz.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GermanReadingQuiz.Controllers;

public class AdminController : Controller
{
    private readonly AppDbContext _db;
    private readonly IArticleGenerationService _generationService;
    private readonly IConfiguration _configuration;
    private readonly ILogger<AdminController> _logger;

    public AdminController(
        AppDbContext db,
        IArticleGenerationService generationService,
        IConfiguration configuration,
        ILogger<AdminController> logger)
    {
        _db = db;
        _generationService = generationService;
        _configuration = configuration;
        _logger = logger;
    }

    [HttpGet]
    [AllowAnonymous]
    public IActionResult Login(string? returnUrl = null)
    {
        if (User.Identity?.IsAuthenticated == true)
        {
            return RedirectToAction(nameof(Index));
        }

        return View(new AdminLoginViewModel { ReturnUrl = returnUrl });
    }

    [HttpPost]
    [AllowAnonymous]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Login(AdminLoginViewModel model)
    {
        if (!ModelState.IsValid)
        {
            return View(model);
        }

        var expectedUsername = _configuration["AdminAuth:Username"] ?? string.Empty;
        var expectedPassword = _configuration["AdminAuth:Password"] ?? string.Empty;

        var isValid = FixedTimeEquals(model.Username.Trim(), expectedUsername) &&
                      FixedTimeEquals(model.Password, expectedPassword);

        if (!isValid)
        {
            _logger.LogWarning("Event=AdminLogin Username={Username} Success=false", model.Username.Trim());
            model.Password = string.Empty;
            model.ErrorMessage = "Kullanıcı adı veya şifre hatalı.";
            return View(model);
        }

        var claims = new List<Claim>
        {
            new(ClaimTypes.Name, expectedUsername),
            new(ClaimTypes.Role, "Admin")
        };

        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        var principal = new ClaimsPrincipal(identity);

        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            principal,
            new AuthenticationProperties { IsPersistent = false });

        _logger.LogInformation("Event=AdminLogin Username={Username} Success=true", expectedUsername);

        if (!string.IsNullOrWhiteSpace(model.ReturnUrl) && Url.IsLocalUrl(model.ReturnUrl))
        {
            return LocalRedirect(model.ReturnUrl);
        }

        return RedirectToAction(nameof(Index));
    }

    [HttpPost]
    [Authorize]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return RedirectToAction("Index", "Home");
    }

    [HttpGet]
    [Authorize]
    public IActionResult Index()
    {
        return View(new GenerateArticleViewModel());
    }

    [HttpPost]
    [Authorize]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Index(
        GenerateArticleViewModel model,
        CancellationToken cancellationToken = default)
    {
        model.Level = (model.Level ?? string.Empty).Trim().ToUpperInvariant();
        model.Topic = (model.Topic ?? string.Empty).Trim();

        if (!ModelState.IsValid)
        {
            _logger.LogWarning("Event=ValidationFailed Context=AdminGenerate Reason=InvalidFormModelState");
            return View(model);
        }

        var result = await _generationService.GenerateAsync(
            model.Level,
            model.Topic,
            model.TargetWordCount,
            cancellationToken);

        if (!result.Success || result.Article is null)
        {
            model.ErrorMessage = result.ErrorMessageTr ??
                "İçerik üretilirken bir hata oluştu. Lütfen tekrar deneyin.";
            return View(model);
        }

        _db.Articles.Add(result.Article);
        await _db.SaveChangesAsync(cancellationToken);

        _logger.LogInformation(
            "Event=ArticleSaved ArticleId={ArticleId} Level={Level} WordCount={WordCount}",
            result.Article.Id,
            result.Article.Level,
            result.Article.WordCount);

        return View(new GenerateArticleViewModel
        {
            Level = model.Level,
            TargetWordCount = model.TargetWordCount,
            SuccessMessage = "Makale ve 5 soruluk test başarıyla üretilip veritabanına kaydedildi.",
            CreatedArticleId = result.Article.Id,
            CreatedArticleTitle = result.Article.Title
        });
    }

    private static bool FixedTimeEquals(string a, string b)
    {
        var hashA = SHA256.HashData(Encoding.UTF8.GetBytes(a));
        var hashB = SHA256.HashData(Encoding.UTF8.GetBytes(b));
        return CryptographicOperations.FixedTimeEquals(hashA, hashB);
    }
}
