from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn

out = "docs/ClearValue-ML-Training-Guide.docx"
d = Document(); sec = d.sections[0]
sec.top_margin = sec.bottom_margin = sec.left_margin = sec.right_margin = Inches(1)
normal=d.styles["Normal"]; normal.font.name="Calibri"; normal._element.rPr.rFonts.set(qn("w:ascii"),"Calibri"); normal.font.size=Pt(11); normal.paragraph_format.space_after=Pt(6)
for n,s in [("Heading 1",16),("Heading 2",13)]:
 st=d.styles[n]; st.font.name="Calibri"; st.font.size=Pt(s); st.font.color.rgb=RGBColor(46,116,181)

title=d.add_paragraph(); r=title.add_run("ClearValue DCF ML\nTraining Guide"); r.font.name="Calibri"; r.font.size=Pt(27); r.font.bold=True; r.font.color.rgb=RGBColor(16,42,67)
d.add_paragraph("Version 2 | Bring your own TensorFlow.js financial forecast model")
d.add_paragraph("This guide is the contract between your trained model and the ClearValue DCF ML web application. If you follow it, deployment requires only placing the exported model at the configured model path.")

d.add_heading("Required model contract",1)
for x in ["Model format: TensorFlow.js GraphModel, exported as model.json plus weight shard files.","Input: one float32 row containing exactly 14 features.","Output: three numbers in this fixed order: revenue growth %, EBITDA margin %, net working capital as % of revenue.","Scaling: include the fitted Keras Normalization layer inside your model. Do not use a separate scaler file in the app."]:
 d.add_paragraph(x,style="List Bullet")

d.add_heading("Dataset fields",1)
rows=[("Time keys","company_id, fiscal_date"),("Historical revenue","revenue_t3, revenue_t2, revenue_t1; oldest to newest; positive and in one consistent unit"),("Historical profitability","ebitda_margin_t3, ebitda_margin_t2, ebitda_margin_t1; percentage points"),("Working-capital drivers","dso, dio, dpo; all measured in days"),("Cost of capital drivers","risk_free_rate_pct, beta, credit_spread_pct"),("Targets","target_revenue_growth_pct, target_ebitda_margin_pct, target_nwc_pct for the next fiscal period")]
t=d.add_table(rows=0,cols=2); t.style="Table Grid"
for a,b in rows:
 c=t.add_row().cells;c[0].text=a;c[1].text=b
 for run in c[0].paragraphs[0].runs:run.font.bold=True

d.add_heading("Exact numeric preprocessing",1)
d.add_paragraph("Run this order identically in training and in model validation. The browser application follows this same contract before invoking the model.")
code='''positive(x) = max(float(x), 0.01)\ngrowth(newer, older) = (positive(newer) / positive(older) - 1) * 100\n\n[log1p(revenue_t3), log1p(revenue_t2), log1p(revenue_t1),\n growth(revenue_t2, revenue_t3), growth(revenue_t1, revenue_t2),\n ebitda_margin_t3, ebitda_margin_t2, ebitda_margin_t1,\n dso, dio, dpo, risk_free_rate_pct, beta, credit_spread_pct]'''
p=d.add_paragraph(); run=p.add_run(code); run.font.name="Consolas"; run.font.size=Pt(9)

d.add_heading("Preprocessing rules",1)
for x in ["Sort by company and fiscal date before creating historical periods. Never let future data enter a feature row.","Drop rows with missing targets, margin history, DSO/DIO/DPO, or beta. Do not forward-fill target data.","Winsorize training features and targets at the 1st and 99th percentile; persist the resulting bounds and apply them to validation/test sets.","Use a time split: earliest 70% train, following 15% validation, final 15% test. Do not use a random split.","Fit normalization only on X_train. Embed that fitted normalizer in the Keras model before export."]:
 d.add_paragraph(x,style="List Number")

d.add_heading("Model and export",1)
d.add_paragraph("A compact multi-output neural network is a good starting point: input(14) → Normalization → Dense(64, ReLU) → Dropout(0.15) → Dense(32, ReLU) → Dense(3). Train with MSE loss and report MAE. Use early stopping on validation loss.")
d.add_paragraph("Save and convert the model using TensorFlow.js converter. Place the entire generated folder at Version 2/public/models/forecast/. This includes model.json and every .bin shard. The app default path is /models/forecast/model.json.")

d.add_heading("Before you deploy",1)
for x in ["Confirm input shape [null, 14] and three-number output.","Run the same test row in Python and the browser; results should differ only by normal floating-point rounding.","Benchmark against naive historical-growth and historical-margin baselines. Keep the model only if out-of-time error improves.","Review predictions for extreme or economically implausible growth, margin, and working-capital values."]:
 d.add_paragraph(x,style="List Bullet")

d.add_paragraph("The complete copy-ready Python examples and schema are in Version 2/docs/TRAINING_AND_MODEL_CONTRACT.md.")
d.save(out)
print(out)
