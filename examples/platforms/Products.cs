using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.Json.Serialization;
using System.Threading;
using System.Threading.Tasks;
using KizunaSync.Search;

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

        return await supabase.SearchRowsAsync<ProductHit>(
            "products",
            term,
            cancellationToken: cancellationToken);
    }
}
