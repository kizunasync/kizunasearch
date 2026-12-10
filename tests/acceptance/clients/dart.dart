import 'dart:convert';
import 'dart:io';
import 'package:kizunasearch/kizunasearch.dart';
import 'package:supabase/supabase.dart';

Future<void> main() async {
  final env = Platform.environment;
  final client = SupabaseClient(env['KS_URL']!, env['KS_KEY']!);
  final input = await File(env['KS_CASES']!).readAsString();
  final results = <Object>[];
  try {
    for (final item in jsonDecode(input) as List) {
      final String table = item['table'];
      final String query = item['q'];
      try {
        final response = item.containsKey('page')
            ? await client.searchPage(
                table,
                query,
                field: item['field'],
                comparison: item['comparison'],
                options: item['options'],
                page: item['page'],
              )
            : await client.searchRows(
                table,
                query,
                field: item['field'],
                comparison: item['comparison'],
                options: item['options'],
              );
        results.add(response);
      } catch (error) {
        results.add({'rejected': true, 'reason': error.runtimeType.toString()});
      }
    }
    await File(env['KS_RESULTS']!).writeAsString(jsonEncode(results));
  } finally {
    await client.dispose();
  }
}
