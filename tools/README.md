# Tools

Scripts that turn the European Commission's published files into data modules for the app.
The source files are downloaded into `tools/.cache/` (not committed) and the generated
modules are written to `app/src/data/`.

```
python3 tools/fetch_sources.py            # download the official files into tools/.cache/
python3 tools/import_default_values.py    # -> app/src/data/default-values.mjs
python3 tools/import_benchmarks.py        # -> app/src/data/benchmarks.mjs
```

Requires Python 3.10+ and `openpyxl`. The generated files record the source link, the SHA-256
of the source file and the Commission's own version note, so anyone can check them.
