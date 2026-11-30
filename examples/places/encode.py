"""Rebuild the static café ranking using Xenova/all-MiniLM-L6-v2 on CPU."""
import json
from pathlib import Path
import sys

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

queries = [
    'quiet café to work in', 'quiet place to work', 'late night jazz',
    'breakfast with kids', 'outdoor seating with a dog', 'gluten free cakes',
    'coffee before the train', 'buy freshly roasted beans', 'lunch by the water',
    'read a book', 'somewhere to charge my laptop', 'weekend brunch',
]
places = [
    ('Music café', 334, -60), ('Coffee shop with study desks', 668, 143),
    ('Riverside lunch terrace', 840, 25), ('Jazz club open until midnight', 900, -20),
    ('Dog-friendly patio', 780, -100), ('Library reading room', 460, -147),
    ('Gluten-free bakery', 510, 3), ('Station espresso bar', 940, 171),
    ('Family breakfast café', 525, 80), ('Small batch coffee roaster', 960, 66),
    ('Laptop tables and power outlets', 920, -142), ('Sunday brunch garden', 970, 111),
]

root = Path(sys.argv[1])
model = ort.InferenceSession(str(root / 'model_quantized.onnx'), providers=['CPUExecutionProvider'])
tokenizer = Tokenizer.from_file(str(root / 'tokenizer.json'))


def embed(text):
    tokens = tokenizer.encode(text)
    inputs = {'input_ids': tokens.ids, 'attention_mask': tokens.attention_mask,
              'token_type_ids': tokens.type_ids}
    encoded = model.run(None, {key: np.array([value], dtype=np.int64)
                               for key, value in inputs.items()})[0][0]
    vector = encoded.mean(axis=0)
    return vector / np.linalg.norm(vector)


def vector(text):
    return [round(float(value), 8) for value in embed(text)]


if '--vectors' in sys.argv:
    print(json.dumps({
        'model': 'Xenova/all-MiniLM-L6-v2',
        'queries': {text: vector(text) for text in queries},
        'places': {name: vector(name) for name, _, _ in places},
    }, ensure_ascii=False, separators=(',', ':')))
    sys.exit(0)

if '--stdin' in sys.argv:
    for line in sys.stdin:
        request = json.loads(line)
        text = request['query']
        if not isinstance(text, str) or not 1 <= len(text) <= 80:
            print(json.dumps({'error': 'Invalid query'}), flush=True)
            continue
        print(json.dumps({'id': request['id'], 'vector': vector(text)}), flush=True)
    sys.exit(0)


terms = np.stack([embed(q) for q in queries])
cafes = [dict(label=label, distance=distance, angle=angle,
              scores=[round(float(score), 4) for score in terms @ embed(label)])
         for label, distance, angle in places]
print(json.dumps(dict(queries=queries, cafes=cafes), ensure_ascii=False, indent=2))
