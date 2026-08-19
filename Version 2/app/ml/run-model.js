import * as tf from "@tensorflow/tfjs";
import { MODEL_PATH } from "./model-config";

let loadedModel;

// Expected output: [revenue_growth_pct, ebitda_margin_pct, nwc_percent_of_revenue].
export async function runForecast(features) {
  loadedModel ||= await tf.loadGraphModel(MODEL_PATH);
  const input = tf.tensor2d([features], [1, features.length], "float32");
  const result = loadedModel.predict(input);
  const output = Array.isArray(result) ? result[0] : result;
  const values = Array.from(await output.data());
  tf.dispose([input, ...(Array.isArray(result) ? result : [result])]);
  if (values.length < 3 || values.some((x) => !Number.isFinite(x))) throw new Error("The model must return three finite values: growth %, EBITDA margin %, NWC %.");
  return { revenueGrowth: values[0], ebitdaMargin: values[1], nwcPercent: values[2] };
}
