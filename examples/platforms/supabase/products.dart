import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

class Products extends StatefulWidget {
  const Products({super.key, required this.supabase});

  final SupabaseClient supabase;

  @override
  State<Products> createState() => _ProductsState();
}

class _ProductsState extends State<Products> {
  final _query = TextEditingController(text: 'headphones');
  List<Map<String, dynamic>>? _hits;
  bool _loading = false;
  bool _failed = false;

  @override
  void dispose() {
    _query.dispose();
    super.dispose();
  }

  Future<void> _search() async {
    final term = _query.text.trim();
    if (_loading || term.isEmpty || term.runes.length > 80) return;

    setState(() {
      _loading = true;
      _failed = false;
      _hits = null;
    });

    try {
      final result = await widget.supabase.rpc(
        'kizunasearch_products',
        params: {'q': term},
      );
      final rows = List<Map<String, dynamic>>.from(result);
      if (mounted) setState(() => _hits = rows);
    } catch (_) {
      if (mounted) setState(() => _failed = true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        TextField(
          controller: _query,
          enabled: !_loading,
          maxLength: 80,
          decoration: const InputDecoration(labelText: 'Product'),
          textInputAction: TextInputAction.search,
          onSubmitted: (_) => _search(),
        ),
        ElevatedButton(
          onPressed: _loading ? null : _search,
          child: Text(_loading ? 'Searching…' : 'Search'),
        ),
        if (_failed)
          const Text('Search failed. Try again.')
        else if (_hits?.isEmpty == true)
          const Text('Try a different product name.'),
        for (final hit in _hits ?? <Map<String, dynamic>>[])
          ListTile(
            key: ValueKey(hit['id']),
            title: Text(hit['fields']['name'] ?? hit['id']),
          ),
      ],
    );
  }
}
