// UC-01, UC-02, UC-03 | KR-01, KR-02, KR-03, KR-05, KR-06, KR-13, KR-14: Anonim ogrenci okuma ve test denetleyicisi

using GermanReadingQuiz.Data;
using GermanReadingQuiz.Models.ViewModels;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace GermanReadingQuiz.Controllers;

public class HomeController : Controller
{
    private readonly AppDbContext _db;
    private readonly ILogger<HomeController> _logger;

    public HomeController(AppDbContext db, ILogger<HomeController> logger)
    {
        _db = db;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> Index(string level = "A1", CancellationToken cancellationToken = default)
    {
        var normalizedLevel = string.IsNullOrWhiteSpace(level) ? "A1" : level.Trim().ToUpperInvariant();
        if (!ArticleListViewModel.ValidLevels.Contains(normalizedLevel))
        {
            normalizedLevel = "A1";
        }

        var articles = await _db.Articles
            .AsNoTracking()
            .Where(a => a.Level == normalizedLevel)
            .OrderByDescending(a => a.CreatedAtUtc)
            .ThenByDescending(a => a.Id)
            .Select(a => new ArticleListItemViewModel
            {
                Id = a.Id,
                Level = a.Level,
                Topic = a.Topic,
                Title = a.Title,
                WordCount = a.WordCount,
                CreatedAtUtc = a.CreatedAtUtc
            })
            .ToListAsync(cancellationToken);

        var vm = new ArticleListViewModel
        {
            SelectedLevel = normalizedLevel,
            Articles = articles
        };

        return View(vm);
    }

    [HttpGet]
    public async Task<IActionResult> Detail(int id, CancellationToken cancellationToken = default)
    {
        var article = await _db.Articles
            .AsNoTracking()
            .Include(a => a.Questions)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (article is null)
        {
            return NotFound();
        }

        var vm = new ArticleDetailViewModel
        {
            Id = article.Id,
            Level = article.Level,
            Topic = article.Topic,
            Title = article.Title,
            Content = article.Content,
            WordCount = article.WordCount,
            CreatedAtUtc = article.CreatedAtUtc,
            Questions = article.Questions
                .OrderBy(q => q.DisplayOrder)
                .Select(q => new QuestionItemViewModel
                {
                    QuestionId = q.Id,
                    DisplayOrder = q.DisplayOrder,
                    QuestionType = q.QuestionType,
                    QuestionText = q.QuestionText,
                    Options = [q.OptionA, q.OptionB, q.OptionC, q.OptionD]
                })
                .ToList()
        };

        return View(vm);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Detail(
        int id,
        DetailPostModel postModel,
        CancellationToken cancellationToken = default)
    {
        var article = await _db.Articles
            .AsNoTracking()
            .Include(a => a.Questions)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

        if (article is null)
        {
            return NotFound();
        }

        var orderedQuestions = article.Questions.OrderBy(q => q.DisplayOrder).ToList();
        var answers = postModel?.Answers ?? new Dictionary<int, int?>();
        var missingCount = 0;

        var questionItems = new List<QuestionItemViewModel>(orderedQuestions.Count);
        foreach (var q in orderedQuestions)
        {
            answers.TryGetValue(q.Id, out var selected);
            var isValidChoice = selected.HasValue && selected.Value >= 0 && selected.Value <= 3;
            if (!isValidChoice)
            {
                missingCount++;
            }

            questionItems.Add(new QuestionItemViewModel
            {
                QuestionId = q.Id,
                DisplayOrder = q.DisplayOrder,
                QuestionType = q.QuestionType,
                QuestionText = q.QuestionText,
                Options = [q.OptionA, q.OptionB, q.OptionC, q.OptionD],
                SelectedIndex = isValidChoice ? selected : null,
                IsMissing = !isValidChoice
            });
        }

        var vm = new ArticleDetailViewModel
        {
            Id = article.Id,
            Level = article.Level,
            Topic = article.Topic,
            Title = article.Title,
            Content = article.Content,
            WordCount = article.WordCount,
            CreatedAtUtc = article.CreatedAtUtc,
            Questions = questionItems
        };

        if (missingCount > 0)
        {
            _logger.LogWarning(
                "Event=ValidationFailed Context=QuizSubmit Reason=MissingAnswers:{Count}",
                missingCount);
            vm.ValidationErrorMessage =
                "Lütfen testi tamamlamak için tüm soruları cevaplayın. Eksik bırakılan sorular aşağıda işaretlenmiştir.";
            return View(vm);
        }

        var score = 0;
        for (var i = 0; i < orderedQuestions.Count; i++)
        {
            var entityQ = orderedQuestions[i];
            var itemVm = vm.Questions[i];
            itemVm.CorrectIndex = entityQ.CorrectIndex;
            itemVm.ExplanationTr = entityQ.ExplanationTr;
            if (itemVm.SelectedIndex == entityQ.CorrectIndex)
            {
                score++;
            }
        }

        vm.IsEvaluated = true;
        vm.Score = score;

        return View(vm);
    }

    [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
    public IActionResult Error()
    {
        var traceId = HttpContext.TraceIdentifier;
        var feature = HttpContext.Features.Get<IExceptionHandlerPathFeature>();

        if (feature?.Error is not null)
        {
            _logger.LogError(
                "Event=UnhandledException TraceIdentifier={TraceIdentifier} Path={Path} ExceptionType={ExceptionType} Message={Message}",
                traceId,
                feature.Path,
                feature.Error.GetType().Name,
                feature.Error.Message);
        }

        ViewData["TraceIdentifier"] = traceId;
        return View();
    }
}
