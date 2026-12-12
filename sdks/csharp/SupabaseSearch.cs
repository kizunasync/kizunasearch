using System.Text.Json;

namespace KizunaSync.Search;

public static class SupabaseSearch
{
    public static async Task<IReadOnlyList<T>> SearchRowsAsync<T>(
        this Supabase.Client client,
        string table,
        string query,
        string? field = null,
        CancellationToken cancellationToken = default,
        string? comparison = null,
        object? options = null)
    {
        var (name, args) = SearchRequest.Create(table, query, field, comparison, options);
        return await RequestAsync<List<T>>(client, name, args, cancellationToken)
            .ConfigureAwait(false);
    }

    public static Task<T> SearchPageAsync<T>(
        this Supabase.Client client,
        string table,
        string query,
        string? field = null,
        string? comparison = null,
        object? options = null,
        object? page = null,
        CancellationToken cancellationToken = default)
    {
        var (name, args) = SearchRequest.Create(table, query, field, comparison, options);
        args["page"] = page ?? new Dictionary<string, object>();
        return RequestAsync<T>(client, name + "_page", args, cancellationToken);
    }

    private static async Task<T> RequestAsync<T>(
        Supabase.Client client,
        string name,
        Dictionary<string, object> args,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var response = await client.Rpc(name, args).WaitAsync(cancellationToken)
            .ConfigureAwait(false);
        cancellationToken.ThrowIfCancellationRequested();
        var content = response.Content ?? throw new JsonException("Missing search response.");
        return JsonSerializer.Deserialize<T>(content)
            ?? throw new JsonException("Unexpected null response.");
    }
}
