# Training and model contract

## What you train

Train one multi-output regression model to predict the next fiscal year's:

1. Revenue growth percentage
2. EBITDA margin percentage
3. Net working capital as a percentage of revenue

Each training row represents one company at one fiscal period. Do not mix future information into its features.

## Minimum raw dataset columns

`company_id, fiscal_date, revenue_t3, revenue_t2, revenue_t1, ebitda_margin_t3, ebitda_margin_t2, ebitda_margin_t1, dso, dio, dpo, risk_free_rate_pct, beta, credit_spread_pct, target_revenue_growth_pct, target_ebitda_margin_pct, target_nwc_pct`

`t1` is the most recent completed fiscal period. `t3` is the oldest. All revenue values must be positive and in one consistent currency/unit. Percentages are plain percentage points: 12.5, not 0.125.

## Exact numeric preprocessing — mandatory

The browser app performs the following transformations before calling the model. Train on exactly the same resulting 14 numbers, in exactly this order.

```python
import numpy as np

FEATURE_NAMES = [
  "log_revenue_t3", "log_revenue_t2", "log_revenue_t1",
  "revenue_growth_t2_pct", "revenue_growth_t1_pct",
  "ebitda_margin_t3_pct", "ebitda_margin_t2_pct", "ebitda_margin_t1_pct",
  "days_sales_outstanding", "days_inventory_outstanding", "days_payables_outstanding",
  "risk_free_rate_pct", "beta", "credit_spread_pct"
]

def positive(x, fallback=0.01):
    return max(float(x) if np.isfinite(x) else 0.0, fallback)

def growth(newer, older):
    return (positive(newer) / positive(older) - 1.0) * 100.0

def make_features(row):
    r3, r2, r1 = positive(row.revenue_t3), positive(row.revenue_t2), positive(row.revenue_t1)
    return np.array([
        np.log1p(r3), np.log1p(r2), np.log1p(r1),
        growth(r2, r3), growth(r1, r2),
        float(row.ebitda_margin_t3), float(row.ebitda_margin_t2), float(row.ebitda_margin_t1),
        float(row.dso), float(row.dio), float(row.dpo),
        float(row.risk_free_rate_pct), float(row.beta), float(row.credit_spread_pct)
    ], dtype=np.float32)
```

## Data cleaning rules

1. Sort each company chronologically before building `t3`, `t2`, and `t1`.
2. Drop rows with missing targets, missing margin data, or missing DSO/DIO/DPO/beta inputs. Do not forward-fill targets.
3. Replace only a missing risk-free rate with the rate from the same fiscal date; otherwise drop the row.
4. Winsorize only training features and targets at the 1st and 99th percentile, saving those bounds. Apply the same bounds to validation and test data.
5. Split by time, never randomly: earliest 70% train, next 15% validation, final 15% test. If multiple companies are present, keep each company's rows chronological.
6. Fit all normalization statistics only on the training split.

## Scaling: embed it in the model

The website only needs the model path, so the model must contain its own normalizer. Use Keras `Normalization`, adapt it on `X_train` only, and place it inside the exported model.

```python
import tensorflow as tf

normalizer = tf.keras.layers.Normalization(axis=-1)
normalizer.adapt(X_train)  # X_train shape: [rows, 14]

inputs = tf.keras.Input(shape=(14,), name="financial_features")
x = normalizer(inputs)
x = tf.keras.layers.Dense(64, activation="relu")(x)
x = tf.keras.layers.Dropout(0.15)(x)
x = tf.keras.layers.Dense(32, activation="relu")(x)
outputs = tf.keras.layers.Dense(3, name="forecast_outputs")(x)
model = tf.keras.Model(inputs, outputs)
model.compile(optimizer=tf.keras.optimizers.Adam(1e-3), loss="mse", metrics=["mae"])
model.fit(X_train, y_train, validation_data=(X_val, y_val), epochs=100, batch_size=32,
          callbacks=[tf.keras.callbacks.EarlyStopping(patience=12, restore_best_weights=True)])
```

The required output order is `[target_revenue_growth_pct, target_ebitda_margin_pct, target_nwc_pct]`. Do not scale targets unless you add the inverse transform inside the exported model itself.

## Export for this app

Install `tensorflowjs` in your training environment, save the Keras model, then convert it:

```bash
tensorflowjs_converter --input_format=keras saved_model.keras public/models/forecast/
```

The output directory must contain `model.json` and one or more binary weight shards. Copy that entire directory to `Version 2/public/models/forecast/`. No code change is required. If you use another location, only change `MODEL_PATH` in `app/ml/model-config.js`.

## Quality checks before deployment

- Assert the model input shape is `[null, 14]`.
- Assert the output contains three finite values in the required order.
- Compare the same test row in Python and the browser; permit only normal floating-point rounding differences.
- Benchmark against a naive baseline: prior-period growth and prior-period EBITDA margin. Keep the ML model only if it improves out-of-time MAE.
- Inspect predictions by industry and company size; flag implausible growth, margin, or NWC outputs before using them in a valuation.
