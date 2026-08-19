# ClearValue DCF ML — Version 2

This is a separate Vercel-ready application. It loads **your own TensorFlow.js model** in the browser, so no API key or server is required.

## Your only app change

After exporting your TensorFlow.js GraphModel, place its `model.json` and weight shard files under `public/models/forecast/`. If you use another location, change the one `MODEL_PATH` constant in `app/ml/model-config.js`.

## Required model interface

- Input: one row of 14 features in the documented order.
- Output: `[revenue_growth_pct, ebitda_margin_pct, nwc_percent_of_revenue]`.
- Format: TensorFlow.js **GraphModel**.
- Scaling: embed a Keras `Normalization` layer inside the model before export; do not rely on a separate scaler file.

See `docs/TRAINING_AND_MODEL_CONTRACT.md` for data fields, exact preprocessing, validation, and export requirements.

## Run and deploy

```bash
cd "Version 2"
npm install
npm run dev
```

Deploy this folder to Vercel by importing the repository and setting **Root Directory** to `Version 2`.
