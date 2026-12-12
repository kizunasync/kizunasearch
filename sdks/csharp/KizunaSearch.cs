using System.Text.RegularExpressions;

namespace KizunaSync.Search;

internal static class SearchRequest
{
    public static (string Name, Dictionary<string, object> Args) Create(
        string table,
        string query,
        string? field,
        string? comparison,
        object? options)
    {
        if (!Regex.IsMatch(table, @"\A[a-z][a-z0-9_]{0,37}\z"))
        {
            throw new ArgumentException("Invalid table name.", nameof(table));
        }
        if (query.EnumerateRunes().Count() > 80)
        {
            throw new ArgumentException("Use at most 80 characters.", nameof(query));
        }

        var args = new Dictionary<string, object> { ["q"] = query };
        if (field is not null) args["search_field"] = field;
        if (comparison is not null) args["comparison"] = comparison;
        if (options is not null) args["options"] = options;
        return ("kizunasearch_" + table, args);
    }
}

public sealed class KizunaSearch<T>(
    Func<string, Dictionary<string, object>, CancellationToken, Task<IReadOnlyList<T>>> rpc)
{
    public async Task<IReadOnlyList<T>> SearchAsync(
        string table,
        string query,
        string? field = null,
        string? comparison = null,
        object? options = null,
        CancellationToken cancellationToken = default)
    {
        var (name, args) = SearchRequest.Create(table, query, field, comparison, options);
        cancellationToken.ThrowIfCancellationRequested();
        var result = await rpc(name, args, cancellationToken).ConfigureAwait(false);
        cancellationToken.ThrowIfCancellationRequested();
        return result;
    }
}
