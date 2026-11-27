// UC-01..UC-05 | KR-07, KR-08, KR-13, KR-14: ASP.NET Core MVC (.NET 10) giris noktasi ve middleware boru hatti

using System.Diagnostics;
using GermanReadingQuiz.Data;
using GermanReadingQuiz.Services;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.WebHost.UseUrls("http://localhost:5080");

builder.Logging.ClearProviders();
builder.Logging.AddSimpleConsole(options =>
{
    options.SingleLine = true;
    options.TimestampFormat = "yyyy-MM-dd HH:mm:ss.fff ";
});

builder.Services.AddControllersWithViews();

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddHttpClient("GeminiClient");
builder.Services.AddScoped<IArticleGenerationService, GeminiArticleGenerationService>();

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.LoginPath = "/Admin/Login";
        options.LogoutPath = "/Admin/Logout";
        options.AccessDeniedPath = "/Admin/Login";
        options.Cookie.Name = ".GermanReadingQuiz.Admin";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
    });

builder.Services.AddAuthorization();

var app = builder.Build();

var startupLogger = app.Services.GetRequiredService<ILogger<Program>>();
var hasGeminiApiKey = !string.IsNullOrWhiteSpace(app.Configuration["GEMINI_API_KEY"]);
var geminiModel = app.Configuration["Gemini:Model"] ?? "gemini-4-hydrogen";
startupLogger.LogInformation(
    "Event=AppStartup HasGeminiApiKey={HasGeminiApiKey} GeminiModel={GeminiModel} Urls=http://localhost:5080",
    hasGeminiApiKey,
    geminiModel);

app.UseExceptionHandler("/Home/Error");

app.Use(async (context, next) =>
{
    var sw = Stopwatch.StartNew();
    await next();
    sw.Stop();

    var reqLogger = context.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("HttpRequest");
    reqLogger.LogInformation(
        "Event=HttpRequest Method={Method} Path={Path} StatusCode={StatusCode} ElapsedMs={ElapsedMs}",
        context.Request.Method,
        context.Request.Path,
        context.Response.StatusCode,
        sw.ElapsedMilliseconds);
});

app.UseStaticFiles();
app.UseRouting();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");

app.Run();
