using KizunaSync.Search;
using System.Text.Json.Nodes;
using System.Text.Json;
using Supabase;

static string Setting(string name) =>
    Environment.GetEnvironmentVariable(name) ?? throw new InvalidOperationException(name);

var client = new Client(Setting("KS_URL"), Setting("KS_KEY"), new SupabaseOptions());
await client.InitializeAsync();
var results = new List<object>();

var cases = JsonNode.Parse(await File.ReadAllTextAsync(Setting("KS_CASES")))!.AsArray();
foreach (var node in cases)
{
    var item = node!.AsObject();
    var table = item["table"]?.GetValue<string>()!;
    var query = item["q"]?.GetValue<string>()!;
    var field = item["field"]?.GetValue<string>();
    var comparison = item["comparison"]?.GetValue<string>();
    var options = item["options"];
    using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(6));

    try
    {
        if (item["page"] is { } page)
        {
            results.Add(await client.SearchPageAsync<JsonElement>(
                table, query, field, comparison, options, page, timeout.Token));
        }
        else
        {
            results.Add(await client.SearchRowsAsync<JsonElement>(
                table, query, field, cancellationToken: timeout.Token,
                comparison: comparison, options: options));
        }
    }
    catch (Exception exception)
    {
        results.Add(new { rejected = true, reason = exception.GetType().Name });
    }
}
var example = await Products.SearchAsync(client, "headpones");
if (!example.Select(hit => hit.Id).Order().SequenceEqual(new[] { "1", "2", "3", "8" }))
{
    throw new InvalidOperationException("The product example returned unexpected rows.");
}
await File.WriteAllTextAsync(Setting("KS_RESULTS"), JsonSerializer.Serialize(results));
