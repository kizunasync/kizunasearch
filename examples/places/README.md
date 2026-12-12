# Reproduce the café example

The example contains twelve fictional cafés around a fixed starting point. The coordinates describe a demonstration area. They are unrelated to real businesses. The seed allows visitors to read the published sample rows.

1. Use an empty test project with Postgres 16 or newer. Check that PGroonga, PostGIS and pgvector are available in the extensions schema.
2. Review `places.sql`, including its grants and row policy. Run that file once to create the table and load the 12 places. Each point uses longitude before latitude.
3. Check the selected columns in `places.json`. Run `search.sql` once to install the generated search functions.
4. For a semantic search, use one of the phrases in `queries.json` as `q` and its array as `options.embedding`. Set `options.mode` to `semantic`. Try `late night jazz` with `lat` 45.46, `lng` 9.18 and `radius_m` 1000, then change the radius to 500. The jazz club is outside the smaller circle.

## Rebuild the vectors

The fixture uses the quantized ONNX weights and tokenizer from [Xenova/all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2). Put `model_quantized.onnx` and `tokenizer.json` together in a directory you control. Use Python with NumPy, onnxruntime and tokenizers installed.

```sh
python encode.py /path/to/model --vectors > vectors.json
```

The script encodes names and phrases, averages the token embeddings and normalizes each vector. Running it without `--vectors` prints the sample names and the cosine similarity scores. For your own records, use a single model revision across all source rows and queries.
