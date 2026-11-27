// UC-01, UC-02, UC-03, UC-05 | KR-01, KR-10, KR-11: EF Core 10 veritabani baglami

using GermanReadingQuiz.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace GermanReadingQuiz.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<Article> Articles => Set<Article>();
    public DbSet<Question> Questions => Set<Question>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Article>(entity =>
        {
            entity.ToTable("Articles");
            entity.HasKey(a => a.Id);
            entity.Property(a => a.Level).HasMaxLength(2).IsRequired();
            entity.Property(a => a.Topic).HasMaxLength(100).IsRequired();
            entity.Property(a => a.Title).HasMaxLength(200).IsRequired();
            entity.Property(a => a.Content).IsRequired();
            entity.Property(a => a.WordCount).IsRequired();
            entity.Property(a => a.CreatedAtUtc).HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasIndex(a => new { a.Level, a.CreatedAtUtc })
                  .HasDatabaseName("IX_Articles_Level_CreatedAtUtc")
                  .IsDescending(false, true);
        });

        modelBuilder.Entity<Question>(entity =>
        {
            entity.ToTable("Questions");
            entity.HasKey(q => q.Id);
            entity.Property(q => q.DisplayOrder).IsRequired();
            entity.Property(q => q.QuestionType).HasMaxLength(20).IsRequired();
            entity.Property(q => q.QuestionText).HasMaxLength(500).IsRequired();
            entity.Property(q => q.OptionA).HasMaxLength(300).IsRequired();
            entity.Property(q => q.OptionB).HasMaxLength(300).IsRequired();
            entity.Property(q => q.OptionC).HasMaxLength(300).IsRequired();
            entity.Property(q => q.OptionD).HasMaxLength(300).IsRequired();
            entity.Property(q => q.CorrectIndex).IsRequired();
            entity.Property(q => q.ExplanationTr).HasMaxLength(1000).IsRequired();

            entity.HasOne(q => q.Article)
                  .WithMany(a => a.Questions)
                  .HasForeignKey(q => q.ArticleId)
                  .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
