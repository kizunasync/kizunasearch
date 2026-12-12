using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading;
using System.Threading.Tasks;

public sealed record ProductFields(
    [property: JsonPropertyName("name")] string? Name);

public sealed record ProductHit(
    [property: JsonPropertyName("id")] string Id,
    [property: JsonPropertyName("fields")] ProductFields Fields);

public static class Products
{
    public static async Task<IReadOnlyList<ProductHit>> SearchAsync(
        Supabase.Client supabase,
        string query,
        CancellationToken cancellationToken = default)
    {
        var term = query.Trim();
        if (term.EnumerateRunes().Count() is < 1 or > 80)
        {
            throw new ArgumentException("Enter between 1 and 80 characters.", nameof(query));
        }

        cancellationToken.ThrowIfCancellationRequested();
        var parameters = new Dictionary<string, object> { ["q"] = term };
        var response = await supabase
            .Rpc("kizunasearch_products", parameters)
            .WaitAsync(cancellationToken);

        var body = response.Content ?? throw new JsonException("Missing response.");
        return JsonSerializer.Deserialize<List<ProductHit>>(body)
            ?? throw new JsonException("Expected an array of results.");
    }
}
