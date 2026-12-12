import 'package:supabase/supabase.dart';

final _table = RegExp(r'^[a-z][a-z0-9_]{0,37}$');

extension KizunaSearch on SupabaseClient {
  Future<List<Map<String, dynamic>>> searchRows(
    String table,
    String query, {
    String? field,
    String? comparison,
    Map<String, dynamic>? options,
  }) async {
    final params = _searchParams(table, query, field, comparison, options);
    final rows = await rpc('kizunasearch_$table', params: params);
    return List<Map<String, dynamic>>.from(rows);
  }

  Future<Map<String, dynamic>> searchPage(
    String table,
    String query, {
    String? field,
    String? comparison,
    Map<String, dynamic>? options,
    Map<String, dynamic> page = const {},
  }) async {
    final params = _searchParams(table, query, field, comparison, options);
    params['page'] = page;
    final result = await rpc('kizunasearch_${table}_page', params: params);
    return Map<String, dynamic>.from(result);
  }
}

Map<String, dynamic> _searchParams(
  String table,
  String query,
  String? field,
  String? comparison,
  Map<String, dynamic>? options,
) {
  if (!_table.hasMatch(table) || query.runes.length > 80) {
    throw ArgumentError('Check the table and query length.');
  }
  return {
    'q': query,
    if (field != null) 'search_field': field,
    if (comparison != null) 'comparison': comparison,
    if (options != null) 'options': options,
  };
}

String matchedText(String text, int start, int length) {
  if (start < 0 || length < 1) {
    throw RangeError('Invalid highlight range.');
  }
  return String.fromCharCodes(
    text.runes.toList().sublist(start, start + length),
  );
}
