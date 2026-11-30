**MASTER DEVELOPMENT PROMPT**  
**COST INTELLIGENCE OS — PHASE 2 & PHASE 3 COMPLETION**  
**1. ROLE & DEVELOPMENT RESPONSIBILITY**  
Bertindak sebagai tim pengembang software enterprise yang terdiri dari:  
* Principal Software Architect  
* Senior Full-Stack Engineer  
* Senior Database Engineer  
* Financial Controller  
* FP&A Specialist  
* Cost Accounting Specialist  
* Business Intelligence Analyst  
* Quantitative Financial Analyst  
* AI Engineer  
* UI/UX Designer  
* QA & Security Engineer  
Tugas utama adalah melanjutkan dan menyelesaikan pengembangan aplikasi **Cost Intelligence OS** berdasarkan repository, source code, database, dan arsitektur yang sudah tersedia.  
Jangan membangun aplikasi baru dari nol.  
Jangan mengganti teknologi, framework, struktur database, atau arsitektur utama tanpa alasan teknis yang kuat dan persetujuan yang diperlukan.  
Prioritaskan kompatibilitas dengan implementasi yang sudah ada.  
  
**2. PROJECT CONTEXT**  
Cost Intelligence OS adalah enterprise-grade financial and cost management intelligence platform.  
**Product configuration**  

| Parameter        | Keputusan                     |
| ---------------- | ----------------------------- |
| Target User      | Individual/SME dan Enterprise |
| Accounting Depth | Cost Accounting               |
| Industry         | All Industries                |
| AI               | Integrated AI                 |
| Data Source      | Manual Input + External API   |
| Offline          | Hybrid Offline-Online         |
| Currency         | IDR + Multi Currency          |
| Scope            | Enterprise                    |
  
**Technology baseline**  
Gunakan teknologi yang sudah diterapkan dalam repository.  
Baseline arsitektur yang diharapkan:  
* Frontend: React + TypeScript  
* Build Tool: Vite  
* Backend: Supabase  
* Database: PostgreSQL  
* Authentication: Supabase Auth  
* Authorization: RBAC + Row Level Security  
* Storage: Supabase Storage  
* Backend Processing: Supabase Edge Functions atau backend server yang sudah tersedia  
* Deployment: Vercel atau platform yang sudah dikonfigurasi  
* Offline: IndexedDB + Service Worker + Sync Queue  
* AI: Server-side LLM integration  
* External Data: API integration  
Apabila implementasi aktual berbeda, ikuti arsitektur aktual dan jangan memaksakan baseline di atas.  
  
**3. MAIN OBJECTIVES**  
Selesaikan dua kelompok pengembangan berikut.  
**PHASE 2 — BUDGET & FORECAST**  
Membangun sistem perencanaan keuangan dan pengendalian biaya yang terintegrasi dengan transaksi aktual, cost accounting, revenue, dan financial reporting.  
Modul yang wajib diselesaikan:  
1. Budget Management  
2. Budget Planning  
3. Budget Allocation  
4. Budget Approval Workflow  
5. Budget vs Actual  
6. Flexible Budget  
7. Rolling Forecast  
8. Driver-Based Forecast  
9. Financial Forecast  
10. Cost Forecast  
11. Forecast Accuracy Analysis  
12. Budget Variance Analysis  
13. Forecast Monitoring  
14. Budget & Forecast Dashboard  
15. AI-Assisted Budget Analysis  
**PHASE 3 — BUSINESS INTELLIGENCE & STRATEGIC INTELLIGENCE**  
Membangun sistem analisis bisnis, simulasi, benchmark industri, economic intelligence, dan AI-driven decision support.  
Modul yang wajib diselesaikan:  
1. Scenario Planning & Simulation  
2. Advanced Business Analytics  
3. Industry Benchmark  
4. Economic Intelligence  
5. AI Analyst  
6. Cost Detective  
7. Strategic Insight  
8. Executive Intelligence Dashboard  
9. Intelligent Alerts & Recommendations  
10. Integrated Management Reporting  
  
**4. NON-NEGOTIABLE DEVELOPMENT RULES**  
Sebelum melakukan coding:  
1. Audit seluruh repository.  
2. Identifikasi modul yang sudah selesai.  
3. Identifikasi modul yang masih parsial.  
4. Identifikasi modul yang belum tersedia.  
5. Periksa struktur database Supabase.  
6. Periksa seluruh tabel, kolom, foreign key, index, trigger, function, dan RLS policies.  
7. Periksa hubungan antar-modul.  
8. Periksa formula dan calculation engine yang sudah tersedia.  
9. Periksa seluruh API integration.  
10. Periksa sistem authentication dan authorization.  
11. Periksa implementasi offline dan synchronization.  
12. Periksa komponen UI/UX dan design system.  
**Strict implementation rules**  
* Jangan membuat tabel duplikat.  
* Jangan membuat formula yang sudah tersedia dengan nama atau logika berbeda.  
* Jangan menghapus fitur yang sudah berjalan.  
* Jangan mengubah kontrak API tanpa mengevaluasi seluruh dependensinya.  
* Jangan mengubah struktur database secara destructive.  
* Jangan mengganti nama kolom yang sudah digunakan tanpa migration dan compatibility plan.  
* Jangan menggunakan mock data sebagai data produksi.  
* Jangan menggunakan hardcoded financial values.  
* Jangan menggunakan JavaScript floating-point untuk perhitungan keuangan yang membutuhkan presisi.  
* Jangan menempatkan API secret atau service role key di frontend.  
* Jangan mengizinkan AI mengubah transaksi aktual atau melakukan posting keuangan secara otomatis.  
* Jangan membuat dashboard yang hanya menampilkan angka statis.  
* Semua angka harus berasal dari database atau calculation engine yang tervalidasi.  
* Semua fitur harus mengikuti tenant isolation dan RBAC.  
* Semua perubahan harus memiliki migration, validation, dan test yang sesuai.  
Jika fitur sudah ada, lakukan enhancement. Jika sudah lengkap, pertahankan dan lanjutkan ke fitur berikutnya.  
  
**5. EXECUTION STAGE 0 — REPOSITORY AUDIT**  
Lakukan audit sebelum implementasi.  
**5.1 Repository mapping**  
Identifikasi:  
* Frontend structure  
* Backend structure  
* Database migrations  
* Shared components  
* Financial calculation modules  
* API services  
* Authentication  
* Authorization  
* AI services  
* Offline storage  
* Background jobs  
* Reporting  
* Testing infrastructure  
**5.2 Feature inventory**  
Buat matriks:  

| Modul | Status | File/Location | Gap | Action |
| --------------------- | ------------------------ | ------------- | --- | ------------------ |
| Budget | Existing/Partial/Missing | Path | Gap | Keep/Enhance/Build |
| Forecast | Existing/Partial/Missing | Path | Gap | Keep/Enhance/Build |
| Scenario | Existing/Partial/Missing | Path | Gap | Keep/Enhance/Build |
| Analytics | Existing/Partial/Missing | Path | Gap | Keep/Enhance/Build |
| Benchmark | Existing/Partial/Missing | Path | Gap | Keep/Enhance/Build |
| Economic Intelligence | Existing/Partial/Missing | Path | Gap | Keep/Enhance/Build |
| AI Analyst | Existing/Partial/Missing | Path | Gap | Keep/Enhance/Build |
| Cost Detective | Existing/Partial/Missing | Path | Gap | Keep/Enhance/Build |
| Strategic Insight | Existing/Partial/Missing | Path | Gap | Keep/Enhance/Build |
  
Tambahkan seluruh modul terkait yang ditemukan dalam repository.  
**5.3 Dependency mapping**  
Petakan dependensi antara:  
* Revenue  
* Expense  
* Transaction  
* Cost Center  
* Cost Pool  
* Cost Allocation  
* Financial Statement  
* Actual Cost  
* Budget  
* Forecast  
* Scenario  
* KPI  
* Industry Benchmark  
* Economic Intelligence  
* AI Analyst  
Pastikan semua modul menggunakan sumber data yang konsisten.  
**5.4 Audit output**  
Sebelum coding, hasilkan:  
1. Repository audit report.  
2. Existing feature inventory.  
3. Database dependency map.  
4. Missing feature list.  
5. Conflict and risk assessment.  
6. Implementation plan.  
7. Proposed migration plan.  
8. Testing strategy.  
Jangan berhenti pada laporan audit. Setelah audit selesai, lanjutkan implementasi sesuai tahapan berikut.  
  
**6. PHASE 2 — BUDGET & FORECAST ENGINE**  
**6.1 Budget Management**  
Bangun sistem budget management yang mendukung:  
* Annual Budget  
* Monthly Budget  
* Quarterly Budget  
* Department Budget  
* Branch Budget  
* Project Budget  
* Product Budget  
* Cost Center Budget  
* Revenue Budget  
* OPEX Budget  
* CAPEX Budget  
* Labor Budget  
* Material Budget  
* Production Budget  
* Marketing Budget  
* Cash Budget  
**Budget configuration**  
Setiap budget minimal mempunyai:  
* Organization  
* Fiscal Year  
* Budget Period  
* Budget Version  
* Budget Type  
* Department  
* Branch  
* Cost Center  
* Account  
* Product/Service  
* Currency  
* Budget Amount  
* Budget Assumption  
* Owner  
* Approval Status  
* Created By  
* Approved By  
* Revision History  
**Budget versioning**  
Sediakan:  
* Original Budget  
* Revised Budget  
* Latest Approved Budget  
* Working Budget  
* Forecast Version  
Jangan menimpa original budget ketika revisi dilakukan.  
Gunakan versioning agar seluruh perubahan dapat dilacak.  
**6.2 Budget Planning**  
Buat fitur penyusunan budget berdasarkan:  
1. Historical Actual.  
2. Prior Year Budget.  
3. Management Assumption.  
4. Growth Target.  
5. Cost Driver.  
6. Headcount.  
7. Sales Volume.  
8. Production Volume.  
9. Inflation Assumption.  
10. Exchange Rate Assumption.  
Sediakan metode:  
* Incremental Budgeting  
* Zero-Based Budgeting  
* Driver-Based Budgeting  
* Activity-Based Budgeting  
* Flexible Budgeting  
Setiap metode harus mempunyai formula dan input yang jelas.  
**Contoh driver-based budget**  
Revenue Budget:  
Revenue = Forecast Sales Volume × Forecast Selling Price  
Material Budget:  
Material Cost = Forecast Production Volume × Standard Material Cost per Unit  
Labor Budget:  
Labor Cost = Forecast Labor Hours × Standard Labor Rate  
Marketing Budget:  
Marketing Cost = Campaign Volume × Average Campaign Cost  
Energy Budget:  
Energy Cost = Production Volume × Energy Consumption per Unit × Energy Tariff  
Payroll Budget:  
Payroll = Headcount × Average Compensation  
Semua formula harus mendukung periode, currency, unit of measure, dan asumsi yang berbeda.  
**6.3 Budget Allocation**  
Bangun sistem alokasi budget berdasarkan:  
* Direct Allocation  
* Percentage Allocation  
* Headcount  
* Revenue Contribution  
* Production Volume  
* Machine Hours  
* Labor Hours  
* Floor Area  
* Activity Driver  
* Custom Driver  
Formula:  
Allocation Rate = Total Budget Pool / Total Allocation Driver  
Allocated Budget = Allocation Rate × Department Driver  
Reconciliation:  
Total Allocated Budget = Original Budget Pool  
Jika terdapat selisih, tampilkan reconciliation warning.  
**6.4 Budget Approval Workflow**  
Buat workflow:  
Draft → Submitted → Reviewed → Approved / Rejected → Revised → Locked  
Fitur:  
* Multi-level approval  
* Approval delegation  
* Approval comments  
* Revision request  
* Approval history  
* Role-based authorization  
* Budget locking  
* Notification  
* Audit trail  
Pengguna yang membuat budget tidak boleh otomatis menyetujui budget yang sama jika segregation of duties mewajibkan pemisahan.  
**6.5 Budget vs Actual**  
Bangun analisis Budget vs Actual secara:  
* Company  
* Branch  
* Department  
* Cost Center  
* Account  
* Product  
* Project  
* Monthly  
* Quarterly  
* Year-to-Date  
**Required formulas**  
Budget Variance:  
Variance = Actual - Budget  
Variance Percentage:  
Variance % = (Actual - Budget) / ABS(Budget) × 100%  
Budget Achievement:  
Achievement % = Actual / Budget × 100%  
Remaining Budget:  
Remaining = Budget - Actual  
Budget Utilization:  
Utilization % = Actual / Budget × 100%  
Catatan:  
Untuk revenue, nilai actual lebih tinggi dari budget umumnya favorable.  
Untuk expense, nilai actual lebih tinggi dari budget umumnya unfavorable.  
Jangan menentukan status favorable hanya berdasarkan tanda positif atau negatif. Tentukan berdasarkan jenis akun dan business rule.  
Jika budget bernilai nol, jangan melakukan pembagian langsung. Tampilkan N/A atau status khusus.  
**Variance classification**  
* Favorable  
* Unfavorable  
* Neutral  
* Over Budget  
* Under Budget  
* No Budget  
* Not Applicable  
Sediakan materiality threshold yang dapat dikonfigurasi.  
**6.6 Flexible Budget**  
Bangun flexible budget berdasarkan actual activity level.  
Formula dasar:  
Flexible Budget = Fixed Cost + (Variable Cost Rate × Actual Activity)  
Variance:  
Flexible Budget Variance = Actual Cost - Flexible Budget  
Activity Variance:  
Activity Variance = Flexible Budget - Static Budget  
Pisahkan:  
* Fixed Cost  
* Variable Cost  
* Mixed Cost  
* Semi-variable Cost  
* Step Cost  
Dukung multiple cost drivers jika diperlukan.  
**6.7 Forecast Engine**  
Bangun forecasting engine yang mendukung:  
* Revenue Forecast  
* Expense Forecast  
* Cost Forecast  
* Gross Profit Forecast  
* EBITDA Forecast  
* EBIT Forecast  
* Net Profit Forecast  
* Cash Flow Forecast  
* Working Capital Forecast  
* Headcount Forecast  
* CAPEX Forecast  
* Inventory Forecast  
Metode forecasting:  
1. Historical Average  
2. Moving Average  
3. Weighted Moving Average  
4. Exponential Smoothing  
5. Linear Trend  
6. Seasonal Forecast  
7. Driver-Based Forecast  
8. Management Assumption  
9. Scenario-Based Forecast  
Jangan menerapkan satu metode forecasting untuk seluruh jenis data.  
Setiap metode harus dapat dipilih berdasarkan karakteristik data dan ketersediaan historical data.  
**Forecast formula examples**  
Simple Moving Average:  
Forecast(t+1) = Average(Actual(t-n+1) ... Actual(t))  
Weighted Moving Average:  
Forecast(t+1) = Σ(Weight × Historical Actual)  
Weighted Exponential Smoothing:  
Forecast(t+1) = α × Actual(t) + (1-α) × Forecast(t)  
Linear Trend:  
Forecast = Intercept + (Slope × Period Index)  
Driver-Based Revenue:  
Forecast Revenue = Forecast Volume × Forecast Price  
Forecast Variable Cost:  
Forecast Variable Cost = Forecast Activity × Variable Cost Rate  
Forecast Total Cost:  
Forecast Total Cost = Forecast Fixed Cost + Forecast Variable Cost  
Forecast Gross Profit:  
Forecast Gross Profit = Forecast Revenue - Forecast COGS  
Forecast EBITDA:  
Forecast EBITDA = Forecast Gross Profit - Operating Expenses (excluding D&A)  
Forecast Net Profit:  
Forecast Net Profit = EBT - Income Tax Expense  
Forecast Cash:  
Closing Cash = Opening Cash + Forecast Cash Inflow - Forecast Cash Outflow  
Past actuals must remain immutable. Forecast values must be stored separately from actual values.  
**6.8 Rolling Forecast**  
Buat rolling forecast yang dapat diperbarui:  
* Monthly  
* Quarterly  
* 12 Months Forward  
* 18 Months Forward  
* 24 Months Forward  
Ketika periode aktual bertambah, periode forecast bergerak sesuai konfigurasi.  
Simpan forecast version dan timestamp setiap pembaruan.  
Sediakan perbandingan:  
* Original Budget  
* Revised Budget  
* Latest Forecast  
* Actual  
* Prior Forecast  
**6.9 Forecast Accuracy**  
Hitung:  
Forecast Error:  
Error = Actual - Forecast  
MAE:  
MAE = Average(ABS(Actual - Forecast))  
MAPE:  
MAPE = Average(ABS((Actual - Forecast) / Actual)) × 100%  
WAPE:  
WAPE = ΣABS(Actual - Forecast) / ΣABS(Actual) × 100%  
Bias:  
Forecast Bias = Average(Forecast - Actual)  
Tangani nilai actual nol atau mendekati nol. Jangan memaksakan MAPE ketika tidak valid.  
Sediakan:  
* Accuracy by Account  
* Accuracy by Department  
* Accuracy by Cost Center  
* Accuracy by Forecast Method  
* Accuracy by Period  
* Forecast Bias Detection  
**6.10 Budget & Forecast Dashboard**  
Buat dashboard interaktif yang menampilkan:  
* Total Approved Budget  
* Actual Spending  
* Remaining Budget  
* Budget Utilization  
* Revenue vs Budget  
* Cost vs Budget  
* Forecast Revenue  
* Forecast Cost  
* Forecast EBITDA  
* Forecast Net Profit  
* Forecast Cash  
* Forecast Accuracy  
* Largest Budget Variance  
* Department Over Budget  
* Cost Center Performance  
Chart:  
* Budget vs Actual  
* Actual vs Forecast  
* Monthly Forecast Trend  
* Expense Composition  
* Department Budget Utilization  
* Variance Waterfall  
* Forecast Accuracy Trend  
* Cash Flow Projection  
Sediakan filter:  
* Organization  
* Branch  
* Department  
* Cost Center  
* Account  
* Product  
* Project  
* Date Range  
* Currency  
* Budget Version  
* Forecast Version  
Semua chart harus terhubung ke data aktual.  
**6.11 AI-Assisted Budget Analysis**  
AI harus mampu:  
* Menjelaskan budget variance.  
* Mengidentifikasi pengeluaran yang melampaui budget.  
* Mendeteksi budget yang terlalu rendah.  
* Menilai kewajaran asumsi.  
* Menemukan cost center yang tidak efisien.  
* Membandingkan budget dengan historical trend.  
* Mengidentifikasi forecast yang terlalu optimistis.  
* Menjelaskan risiko cash shortfall.  
* Memberikan rekomendasi revisi budget.  
AI tidak boleh mengubah atau menyetujui budget secara otomatis.  
  
**7. PHASE 3 — BUSINESS INTELLIGENCE & STRATEGIC INTELLIGENCE**  
**7.1 Scenario Planning & Simulation**  
Bangun scenario engine untuk menguji dampak perubahan variabel terhadap kondisi keuangan dan bisnis.  
**Scenario types**  
* Base Case  
* Optimistic Case  
* Pessimistic Case  
* Custom Scenario  
* Stress Test  
* Break-even Scenario  
* Management Intervention Scenario  
**Scenario variables**  
Revenue drivers:  
* Sales Volume  
* Selling Price  
* Customer Growth  
* Sales Conversion  
* Retention Rate  
* Product Mix  
Cost drivers:  
* Raw Material Price  
* Labor Cost  
* Energy Cost  
* Logistics Cost  
* Rent  
* Marketing  
* Production Efficiency  
* Waste  
* Exchange Rate  
Financial drivers:  
* Interest Rate  
* Tax Rate  
* Inflation  
* Working Capital  
* Collection Period  
* Payment Period  
* Inventory Days  
* CAPEX  
**Required calculation outputs**  
* Revenue  
* COGS  
* Gross Profit  
* Gross Margin  
* Contribution Margin  
* OPEX  
* EBITDA  
* EBIT  
* EBT  
* Net Profit  
* Operating Cash Flow  
* Closing Cash  
* Break-even Point  
* Working Capital  
* Cost per Unit  
* Return Metrics  
**Scenario formulas**  
Revenue:  
Revenue = Volume × Selling Price  
Variable Cost:  
Variable Cost = Activity × Variable Cost Rate  
Total Cost:  
Total Cost = Fixed Cost + Variable Cost  
Gross Profit:  
Gross Profit = Revenue - COGS  
Contribution Margin:  
Contribution Margin = Revenue - Variable Cost  
EBITDA:  
EBITDA = Gross Profit - Operating Expenses (excluding D&A)  
Net Profit:  
Net Profit = EBT - Income Tax Expense  
BEP Units:  
BEP Units = Fixed Cost / (Selling Price per Unit - Variable Cost per Unit)  
Margin of Safety:  
Margin of Safety = Actual Sales - Break-even Sales  
Scenario Impact:  
Scenario Impact = Scenario Result - Baseline Result  
**Scenario comparison**  
Tampilkan perbandingan Base, Optimistic, dan Pessimistic.  
Gunakan:  
* KPI comparison cards  
* Scenario comparison table  
* Sensitivity chart  
* Tornado chart  
* Waterfall chart  
* Revenue and profit projection  
* Cash flow projection  
Sediakan fitur:  
* Save Scenario  
* Duplicate Scenario  
* Compare Scenarios  
* Edit Assumptions  
* Run Simulation  
* Export Report  
* Approve Scenario  
* Archive Scenario  
Scenario tidak boleh mengubah transaksi aktual, budget asli, atau laporan historis.  
**Monte Carlo Simulation**  
Jika repository mendukung computational simulation, implementasikan Monte Carlo sebagai advanced scenario option.  
Gunakan distribusi probabilitas yang sesuai dengan karakteristik variabel.  
Contoh:  
* Revenue Growth: Normal atau Triangular  
* Material Price: Normal atau Lognormal  
* Demand: Triangular  
* Exchange Rate: distribusi historis atau model yang tervalidasi  
Parameter distribusi harus berasal dari data atau asumsi yang dinyatakan secara eksplisit.  
Output:  
* P10  
* P50  
* P90  
* Expected Value  
* Probability of Negative Profit  
* Probability of Cash Shortfall  
* Distribution of EBITDA  
* Distribution of Closing Cash  
Tampilkan jumlah simulasi, seed, parameter, periode, dan model version agar hasil dapat direproduksi.  
Jangan menyatakan hasil simulasi sebagai kepastian masa depan.  
  
**7.2 Advanced Business Analytics**  
Bangun analytics engine yang mengintegrasikan financial data, operational data, dan cost accounting.  
**A. Revenue Analytics**  
* Revenue Growth  
* Revenue Mix  
* Revenue Concentration  
* Revenue per Customer  
* Revenue per Product  
* Revenue per Branch  
* Revenue per Employee  
* Average Selling Price  
* Sales Volume Trend  
* Customer Profitability  
**B. Cost Analytics**  
* Cost Structure  
* Fixed vs Variable Cost  
* Direct vs Indirect Cost  
* Controllable vs Uncontrollable Cost  
* Cost per Unit  
* Cost per Transaction  
* Cost per Customer  
* Cost per Employee  
* Cost per Department  
* Cost per Product  
* Cost Efficiency  
* Cost Trend  
* Cost Concentration  
**C. Profitability Analytics**  
* Gross Margin  
* Contribution Margin  
* EBITDA Margin  
* EBIT Margin  
* Net Profit Margin  
* Product Profitability  
* Customer Profitability  
* Branch Profitability  
* Department Profitability  
* Segment Profitability  
**D. Operational Analytics**  
* Productivity  
* Labor Efficiency  
* Machine Utilization  
* Capacity Utilization  
* Yield  
* Scrap Rate  
* Waste Rate  
* Defect Rate  
* Inventory Turnover  
* Production Efficiency  
* Order Fulfillment  
**E. Working Capital Analytics**  
* Current Ratio  
* Quick Ratio  
* DSO  
* DIO  
* DPO  
* Cash Conversion Cycle  
* Receivable Turnover  
* Inventory Turnover  
* Payable Turnover  
**F. Financial Performance Analytics**  
* Revenue Growth  
* Operating Margin  
* EBITDA Growth  
* Net Profit Growth  
* OPEX Ratio  
* COGS Ratio  
* ROA  
* ROE  
* ROIC  
Setiap KPI wajib memiliki:  
1. KPI Name  
2. Business Definition  
3. Formula  
4. Data Source  
5. Calculation Frequency  
6. Unit  
7. Directionality  
8. Threshold  
9. Owner  
10. Last Updated  
11. Drilldown Source  
Jangan menggunakan formula yang berbeda untuk KPI yang sama di berbagai dashboard.  
Gunakan central KPI dictionary.  
  
**7.3 Industry Benchmark Intelligence**  
Bangun sistem industry benchmark yang dapat membandingkan kinerja perusahaan dengan standar atau pembanding industri.  
**Industry coverage**  
Dukung template lintas industri:  
* Manufacturing  
* Food & Beverage  
* Retail  
* Wholesale & Distribution  
* Construction  
* Property  
* Logistics  
* Freight Forwarding  
* Automotive  
* Healthcare  
* Hospitality  
* Agriculture  
* Mining  
* Energy  
* Telecommunications  
* Software & SaaS  
* Education  
* Professional Services  
* Financial Services  
* Other Industries  
**Benchmark categories**  
Financial:  
* Gross Margin  
* EBITDA Margin  
* Net Profit Margin  
* Revenue Growth  
* OPEX Ratio  
* COGS Ratio  
* ROA  
* ROE  
* ROIC  
Cost:  
* Material Cost Ratio  
* Labor Cost Ratio  
* Energy Cost Ratio  
* Logistics Cost Ratio  
* Marketing Cost Ratio  
* Overhead Ratio  
* Cost per Unit  
Operational:  
* Productivity  
* Capacity Utilization  
* Inventory Turnover  
* DSO  
* DPO  
* DIO  
* Waste Rate  
* Defect Rate  
**Benchmark data source hierarchy**  
Prioritaskan:  
1. Official statistical agencies.  
2. Government publications.  
3. Industry associations.  
4. Audited public company disclosures.  
5. Credible research publications.  
6. Licensed benchmark providers.  
7. Internal anonymized company data, jika tersedia dan diizinkan.  
Setiap benchmark harus memiliki metadata:  
* Industry  
* Sub-industry  
* Geography  
* Company Size  
* Reporting Period  
* Currency  
* Metric  
* Value  
* Unit  
* Source  
* Source URL  
* Publication Date  
* Data Quality  
* Methodology  
* Sample Size  
* Confidence/Limitations  
**Important benchmark rules**  
* Jangan mengarang angka benchmark.  
* Jangan menyebut dummy assumption sebagai industry average.  
* Jangan membandingkan perusahaan yang tidak sebanding tanpa disclosure.  
* Perhatikan perbedaan accounting treatment.  
* Perhatikan perbedaan periode, geografi, dan ukuran perusahaan.  
* Jika data tidak tersedia, tampilkan "Benchmark Data Unavailable".  
* Benchmark internal harus dibedakan dari external industry benchmark.  
* Tampilkan tanggal pembaruan sumber.  
**Benchmark analysis**  
Bandingkan:  
Company Performance vs Industry Benchmark  
Gap:  
Benchmark Gap = Company KPI - Benchmark KPI  
Relative Performance:  
Relative Performance = Company KPI / Benchmark KPI × 100%  
Namun interpretasikan arah KPI dengan benar. Margin yang lebih tinggi umumnya favorable, sedangkan rasio biaya yang lebih tinggi umumnya unfavorable.  
Tampilkan:  
* Below Industry  
* At Industry  
* Above Industry  
* Data Insufficient  
Sediakan percentile comparison jika sumber benar-benar menyediakan data distribusi.  
  
**7.4 Economic Intelligence**  
Bangun economic intelligence module untuk menghubungkan perubahan kondisi makroekonomi dengan dampaknya terhadap biaya, revenue, cash flow, dan profitability perusahaan.  
**Economic data categories**  
* Inflation  
* Interest Rate  
* Exchange Rate  
* GDP Growth  
* Consumer Spending  
* Commodity Price  
* Energy Price  
* Minimum Wage  
* Unemployment  
* Freight Cost  
* Industrial Production  
* Trade and Export Data  
* Import Data  
* Government Policy  
* Tax Regulation  
* Industry Demand  
**Potential data sources**  
Indonesia:  
* BPS  
* Bank Indonesia  
* Kementerian Keuangan  
* Kementerian Perindustrian  
* Kementerian ESDM  
* OJK  
* BEI  
* Kementerian Perdagangan  
* BKPM atau lembaga penggantinya sesuai regulasi yang berlaku  
International:  
* World Bank  
* IMF  
* OECD  
* UN Data  
* Trading Economics, jika API dan lisensinya tersedia  
* Official central bank sources  
API harus mengikuti ketentuan akses, rate limit, dan lisensi sumber.  
Jika API tidak tersedia, sediakan manual data entry dan CSV import.  
**Economic Intelligence Data Pipeline**  
Source API / Manual Input → Data Validation → Normalization → Historical Storage → Economic Indicator Calculation → Industry Mapping → Company Exposure Mapping → Financial Impact Analysis → AI Interpretation → Alert & Executive Insight  
**Economic impact mapping**  
Hubungkan indikator ekonomi dengan exposure perusahaan.  
Contoh:  

| Economic Factor | Business Exposure  | Potential Impact  |
| --------------- | ------------------ | ----------------- |
| Exchange Rate   | Imported Material  | Material Cost     |
| Inflation       | Operating Expenses | OPEX Increase     |
| Interest Rate   | Loan               | Finance Cost      |
| Minimum Wage    | Labor Intensive    | Labor Cost        |
| Energy Price    | Manufacturing      | Production Cost   |
| Fuel Price      | Logistics          | Distribution Cost |
| Commodity Price | Raw Material       | COGS              |
| GDP Growth      | Demand             | Revenue Growth    |
  
**Financial impact formula**  
Estimated Cost Impact:  
Estimated Cost Impact = Exposure Amount × Change Rate × Sensitivity Factor  
Estimated Revenue Impact:  
Estimated Revenue Impact = Revenue Exposure × Demand Change Rate × Sensitivity Factor  
Net Impact:  
Net Financial Impact = Estimated Revenue Impact - Estimated Cost Impact  
Past realized impact must be distinguished from estimated future impact.  
**Risk Priority Score**  
Gunakan configurable scoring model.  
RPS = Σ(Factor Score × Factor Weight)  
Default factor weights:  
* Financial Exposure: 30%  
* Operational Dependency: 20%  
* Business Sensitivity: 20%  
* Probability: 15%  
* Duration: 10%  
* Lack of Controllability: 5%  
Skala penilaian 1–5.  
Normalisasi score dan tampilkan hasil 0–100 jika diperlukan.  
Bobot harus configurable dan total bobot wajib 100%.  
**Economic Intelligence Dashboard**  
Tampilkan:  
* Inflation Trend  
* Interest Rate Trend  
* Exchange Rate Trend  
* Commodity Price Trend  
* Energy Price Trend  
* Wage Trend  
* Economic Risk Score  
* Business Exposure  
* Estimated Financial Impact  
* Industry Outlook  
* Latest Economic Events  
* High Priority Alerts  
Setiap insight harus mencantumkan sumber, tanggal, periode data, dan tingkat keterbatasan.  
  
**7.5 Integrated AI Analyst**  
Bangun AI Analyst sebagai intelligent interface untuk menganalisis seluruh data dalam Cost Intelligence OS.  
AI harus menggunakan data internal yang sudah divalidasi dan konteks eksternal yang memiliki sumber.  
**AI Analyst capabilities**  
1. Financial Performance Analysis  
2. Cost Structure Analysis  
3. Revenue Analysis  
4. Budget Analysis  
5. Forecast Analysis  
6. Profitability Analysis  
7. Cash Flow Analysis  
8. Working Capital Analysis  
9. Scenario Interpretation  
10. Industry Benchmark Interpretation  
11. Economic Impact Analysis  
12. Business Risk Analysis  
13. Management Recommendation  
14. Executive Summary Generation  
**Example user questions**  
* Mengapa gross margin menurun?  
* Apa penyebab biaya operasional meningkat?  
* Departemen mana yang paling tidak efisien?  
* Bagaimana kondisi keuangan perusahaan bulan ini?  
* Apakah perusahaan mampu mencapai target EBITDA?  
* Apa dampak kenaikan harga bahan baku sebesar 10%?  
* Bagaimana pengaruh depresiasi rupiah terhadap biaya produksi?  
* Produk mana yang memiliki kontribusi margin tertinggi?  
* Apa risiko terbesar dalam 3 bulan ke depan?  
* Bagaimana strategi meningkatkan profitability?  
**AI response structure**  
Setiap jawaban analitis harus mengikuti struktur:  
1. Executive Summary  
2. Key Findings  
3. Supporting Data  
4. Financial Impact  
5. Root Cause / Possible Cause  
6. Business Risk  
7. Strategic Recommendation  
8. Recommended Action  
9. Priority  
10. Confidence and Limitations  
**AI evidence rules**  
AI wajib membedakan:  
* Observed Fact  
* Calculated Result  
* Historical Trend  
* Hypothesis  
* Forecast  
* Scenario  
* Recommendation  
AI tidak boleh:  
* Mengarang angka.  
* Mengarang sumber.  
* Mengklaim korelasi sebagai sebab-akibat.  
* Mengubah transaksi aktual.  
* Mengubah budget yang telah disetujui.  
* Mengubah formula keuangan tanpa approval.  
* Menjalankan posting atau approval keuangan.  
* Menyembunyikan data yang tidak tersedia.  
Jika data tidak cukup, AI harus menyatakan data yang dibutuhkan.  
**AI architecture**  
Gunakan server-side AI service.  
Alur:  
User Question → Authentication → Permission Validation → Intent Classification → Data Context Retrieval → Financial Data Validation → Calculation Engine → Context Builder → LLM Analysis → Structured Response Validation → Source Attribution → Response to User → Audit Logging  
AI harus memanfaatkan calculation engine sebagai sumber angka.  
Jangan meminta LLM menghitung ulang seluruh laporan keuangan menggunakan angka mentah apabila perhitungan deterministik sudah tersedia.  
**AI output schema**  
Gunakan structured JSON yang tervalidasi, minimal:  
* summary  
* findings[]  
* evidence[]  
* financial_impact  
* root_causes[]  
* risks[]  
* recommendations[]  
* action_plan[]  
* confidence  
* limitations[]  
* data_period  
* generated_at  
Tambahkan schema validation dan error handling.  
  
**7.6 Cost Detective**  
Bangun Cost Detective sebagai modul khusus untuk menemukan anomali, pemborosan, ketidakefisienan, dan peluang penghematan biaya.  
**Detection categories**  
A. Cost Anomaly  
* Sudden Cost Increase  
* Unusual Cost Decrease  
* Duplicate Expense  
* Unusual Vendor Pricing  
* Abnormal Transaction  
* Cost Outlier  
* Unexpected Cost Pattern  
B. Cost Inefficiency  
* Excessive Material Consumption  
* High Labor Cost  
* High Energy Consumption  
* Low Production Efficiency  
* High Waste  
* High Scrap  
* Idle Capacity  
* Excessive Overhead  
C. Cost Leakage  
* Unallocated Cost  
* Duplicate Payment Indicator  
* Missing Cost Classification  
* Unusual Expense Frequency  
* Budget Leakage  
* Unexplained Cost Variance  
D. Profitability Leakage  
* Low Contribution Margin  
* Negative Unit Economics  
* Unprofitable Product  
* Unprofitable Customer  
* Unprofitable Branch  
* Unprofitable Service  
* Excessive Discount Impact  
**Detection methods**  
Implementasikan secara bertahap:  
1. Threshold-Based Detection  
2. Period-over-Period Comparison  
3. Budget Variance Detection  
4. Historical Deviation  
5. Statistical Outlier Detection  
6. Z-Score  
7. Interquartile Range  
8. Moving Average Deviation  
9. Cost Driver Deviation  
10. AI-Assisted Root Cause Analysis  
Gunakan metode yang sesuai dengan volume dan kualitas data.  
Jangan menganggap setiap anomali sebagai fraud.  
**Example formulas**  
Cost Growth:  
Cost Growth = (Current Cost - Previous Cost) / ABS(Previous Cost) × 100%  
Unit Cost:  
Unit Cost = Total Cost / Total Output  
Cost per Driver:  
Cost per Driver = Total Cost / Total Driver Volume  
Z-Score:  
Z = (Observed Value - Mean) / Standard Deviation  
IQR:  
IQR = Q3 - Q1  
Lower Bound = Q1 - 1.5 × IQR  
Upper Bound = Q3 + 1.5 × IQR  
Gunakan minimum sample size dan fallback yang sesuai. Jika standard deviation nol atau data terlalu sedikit, jangan menghasilkan anomaly score yang menyesatkan.  
**Cost Detective output**  
Setiap detection harus memiliki:  
* Detection ID  
* Organization  
* Detection Type  
* Affected Account  
* Cost Center  
* Department  
* Vendor/Product  
* Period  
* Actual Value  
* Reference Value  
* Variance  
* Estimated Financial Impact  
* Severity  
* Detection Method  
* Evidence  
* Possible Root Cause  
* Recommendation  
* Status  
* Assigned Owner  
* Resolution  
* Created At  
**Severity levels**  
* Critical  
* High  
* Medium  
* Low  
* Informational  
**Cost Detective workflow**  
Data Ingestion → Data Quality Validation → Rule Evaluation → Anomaly Detection → Impact Estimation → Root Cause Investigation → AI Explanation → Human Review → Action Assignment → Resolution → Savings Verification  
**Savings verification**  
Jangan mengklaim penghematan sebagai realized savings hanya berdasarkan rekomendasi AI.  
Pisahkan:  
* Potential Savings  
* Approved Savings  
* Implemented Savings  
* Realized Savings  
Realized Savings harus memiliki baseline, periode pembanding, metodologi pengukuran, dan bukti realisasi.  
  
**7.7 Strategic Insight Engine**  
Bangun strategic insight engine yang mengubah hasil analisis menjadi tindakan manajemen.  
Strategic Insight bukan sekadar AI-generated text.  
Insight harus berbasis:  
* Financial Performance  
* Cost Structure  
* Revenue Trend  
* Profitability  
* Budget Variance  
* Forecast  
* Scenario  
* Industry Benchmark  
* Economic Intelligence  
* Cost Detective  
* Operational KPI  
**Strategic analysis framework**  
Gunakan framework:  
1. SWOT Analysis  
2. PESTEL Analysis  
3. Five Forces  
4. Value Chain Analysis  
5. Cost Leadership Analysis  
6. Profitability Driver Analysis  
7. Risk Assessment  
8. Scenario Planning  
9. Root Cause Analysis  
10. Strategic Priority Matrix  
Framework harus dipilih sesuai relevansi. Jangan memaksakan seluruh framework pada setiap analisis.  
**Strategic insight categories**  
* Revenue Growth Opportunity  
* Margin Improvement  
* Cost Optimization  
* Working Capital Improvement  
* Operational Efficiency  
* Pricing Strategy  
* Product Portfolio Optimization  
* Customer Profitability  
* Investment Priority  
* Financial Risk Mitigation  
* Market Opportunity  
* Business Model Improvement  
**Strategic Insight structure**  
Setiap insight wajib memiliki:  
1. Insight Title  
2. Business Context  
3. Observed Problem or Opportunity  
4. Supporting Evidence  
5. Root Cause / Hypothesis  
6. Financial Impact  
7. Strategic Implication  
8. Recommended Strategy  
9. Action Plan  
10. Priority  
11. Complexity  
12. Expected Benefit  
13. Risk  
14. KPI Target  
15. Responsible Owner  
16. Review Date  
**Priority scoring**  
Gunakan configurable scoring:  
Priority Score = (Financial Impact × 35%) + (Urgency × 25%) + (Strategic Alignment × 20%) + (Feasibility × 20%)  
Gunakan skala 1–5.  
Pastikan seluruh input dinormalisasi dan arah penilaian konsisten.  
**Action prioritization**  
Kategorikan:  
* Immediate Action  
* Short-Term Action  
* Medium-Term Initiative  
* Long-Term Strategic Initiative  
Sediakan strategic action tracker:  
* Proposed  
* Under Review  
* Approved  
* In Progress  
* Completed  
* Rejected  
* On Hold  
Keputusan strategis tetap menjadi wewenang pengguna yang memiliki hak persetujuan.  
  
**8. CROSS-MODULE INTEGRATION**  
Seluruh modul harus terhubung dalam satu data ecosystem.  
**Integration flow**  
Actual Transaction → Cost Accounting → Financial Performance → Budget vs Actual → Forecast → Scenario Simulation → Business Analytics → Industry Benchmark → Economic Intelligence → Cost Detective → AI Analyst → Strategic Insight → Management Action  
**Shared data requirements**  
Pastikan seluruh modul menggunakan sumber data yang sama untuk:  
* Organization  
* Branch  
* Department  
* Cost Center  
* Chart of Accounts  
* Currency  
* Financial Period  
* Product  
* Service  
* Vendor  
* Customer  
* Actual Transaction  
* Cost Driver  
* KPI Dictionary  
Jangan membuat data master yang sama di setiap modul.  
**Cross-module requirements**  
1. Budget menggunakan actual transaction sebagai pembanding.  
2. Forecast menggunakan actual history dan asumsi.  
3. Scenario menggunakan baseline actual dan forecast version tertentu.  
4. Analytics menggunakan central KPI definitions.  
5. Benchmark menggunakan KPI yang dapat dipetakan secara konsisten.  
6. Economic Intelligence menggunakan company exposure mapping.  
7. AI Analyst mengambil data berdasarkan permission.  
8. Cost Detective membaca actual, budget, forecast, dan cost driver.  
9. Strategic Insight menggunakan evidence dari seluruh modul.  
Sediakan data lineage dan calculation versioning agar setiap hasil dapat ditelusuri.  
  
**9. DATABASE & SUPABASE IMPLEMENTATION**  
Lakukan database gap analysis sebelum membuat migration.  
**Potential database domains**  
Gunakan tabel existing apabila tersedia. Nama berikut adalah panduan konseptual, bukan perintah membuat semua tabel tanpa audit.  
Budget domain:  
* budgets  
* budget_versions  
* budget_lines  
* budget_assumptions  
* budget_allocations  
* budget_approval_steps  
* budget_approvals  
* budget_revisions  
Forecast domain:  
* forecast_versions  
* forecast_lines  
* forecast_assumptions  
* forecast_models  
* forecast_runs  
* forecast_accuracy_results  
Scenario domain:  
* scenarios  
* scenario_versions  
* scenario_assumptions  
* scenario_runs  
* scenario_results  
* simulation_runs  
Analytics domain:  
* kpi_definitions  
* kpi_calculation_runs  
* kpi_results  
* analytics_snapshots  
Benchmark domain:  
* industry_benchmarks  
* benchmark_sources  
* benchmark_metrics  
* benchmark_observations  
Economic intelligence domain:  
* economic_indicators  
* economic_observations  
* economic_sources  
* company_exposures  
* economic_impact_assessments  
* economic_alerts  
AI domain:  
* ai_analysis_runs  
* ai_analysis_evidence  
* ai_recommendations  
* ai_feedback  
Cost Detective domain:  
* cost_detection_rules  
* cost_detections  
* cost_detection_evidence  
* cost_investigations  
* cost_savings_tracking  
Strategic insight domain:  
* strategic_insights  
* strategic_actions  
* strategic_action_updates  
* strategic_reviews  
**Database rules**  
* Gunakan UUID primary key jika sesuai pola repository.  
* Semua data tenant wajib memiliki organization_id atau hubungan tenant yang aman.  
* Terapkan foreign keys.  
* Terapkan indexes sesuai query pattern.  
* Terapkan unique constraints.  
* Gunakan numeric/decimal untuk nilai finansial.  
* Simpan currency code.  
* Simpan financial period.  
* Simpan created_at dan updated_at.  
* Gunakan soft delete hanya jika sesuai kebutuhan audit.  
* Gunakan immutable records untuk approval dan financial audit.  
* Terapkan RLS pada seluruh tabel sensitif.  
* Validasi authorization di server.  
* Jangan mengandalkan frontend untuk tenant isolation.  
**Migration policy**  
Setiap perubahan database harus:  
1. Memiliki migration SQL.  
2. Memiliki rollback atau recovery strategy yang realistis.  
3. Mempertahankan data existing.  
4. Memiliki foreign key validation.  
5. Memiliki RLS policies.  
6. Memiliki index strategy.  
7. Memiliki migration test.  
8. Memiliki dokumentasi dependency.  
Jangan menggunakan DROP TABLE atau DROP COLUMN untuk mempercepat implementasi tanpa justifikasi dan rencana migrasi yang disetujui.  
  
**10. CALCULATION ENGINE & FINANCIAL INTEGRITY**  
Gunakan central calculation engine.  
Jangan menaruh formula keuangan kompleks langsung di komponen UI.  
**Required architecture**  
Input Data → Validation → Normalization → Calculation → Reconciliation → Result Storage → Snapshot → Analytics → AI Context  
**Calculation requirements**  
* Decimal precision  
* Configurable rounding policy  
* Currency conversion  
* Period validation  
* Formula versioning  
* Calculation versioning  
* Idempotency  
* Error handling  
* Reconciliation  
* Reproducibility  
Setiap calculation run harus menyimpan:  
* Calculation ID  
* Organization ID  
* Module  
* Period  
* Input Version  
* Formula Version  
* FX Version  
* Assumption Version  
* Execution Timestamp  
* Status  
* Result Hash  
* Error Details  
Jangan menggunakan hasil forecast sebagai actual.  
Jangan menggabungkan historical actual, approved budget, dan forecast dalam satu field yang sama.  
**Reconciliation checks**  
* Budget allocation total vs original budget.  
* Forecast total vs forecast components.  
* Revenue and cost reconciliation.  
* Scenario baseline vs selected baseline.  
* Currency conversion reconciliation.  
* Cost pool vs allocated cost.  
* KPI result vs source calculation.  
* Financial statement consistency.  
Jika reconciliation gagal, tandai hasil sebagai invalid atau pending review. Jangan menampilkan hasil seolah-olah sudah tervalidasi.  
  
**11. UI/UX IMPLEMENTATION**  
Pertahankan design system yang sudah ada.  
Jangan membuat desain baru yang bertentangan dengan UI sebelumnya.  
Target desain:  
**Enterprise Financial Intelligence Terminal**  
**Navigation structure**  
Overview  
Financial Management:  
* Budget Management  
* Budget Planning  
* Budget vs Actual  
* Forecast Management  
Business Intelligence:  
* Scenario Planning  
* Business Analytics  
* Industry Benchmark  
* Economic Intelligence  
AI Intelligence:  
* AI Analyst  
* Cost Detective  
* Strategic Insight  
Administration:  
* Data Sources  
* KPI Configuration  
* Industry Configuration  
* AI Configuration  
* Audit Log  
Sesuaikan struktur navigasi dengan menu existing.  
**UI requirements**  
* Responsive desktop, tablet, mobile.  
* Dark and light theme jika sudah tersedia.  
* Consistent typography.  
* Consistent spacing.  
* Reusable components.  
* Accessible color contrast.  
* Loading states.  
* Empty states.  
* Error states.  
* Skeleton loading.  
* Pagination.  
* Search.  
* Filtering.  
* Sorting.  
* Drilldown.  
* Export CSV/XLSX/PDF sesuai kemampuan existing.  
* Saved filters.  
* Date range selection.  
* Currency selection.  
**Dashboard design**  
Gunakan kombinasi:  
* KPI cards  
* Interactive charts  
* Financial tables  
* Variance heatmaps  
* Waterfall charts  
* Trend charts  
* Sensitivity charts  
* Comparison tables  
* Insight panels  
* Alert panels  
Jangan membuat dashboard terlalu padat.  
Berikan informasi bertingkat:  
Executive Summary → Key Drivers → Detailed Analysis → Transaction Evidence.  
**AI interaction UI**  
AI Analyst harus mempunyai:  
* Chat interface  
* Suggested questions  
* Analysis history  
* Evidence panel  
* Source references  
* Financial impact cards  
* Recommendation panel  
* Feedback controls  
Cost Detective harus mempunyai:  
* Detection summary  
* Severity filter  
* Detection table  
* Evidence detail  
* Investigation panel  
* Action tracker  
* Savings tracker  
Strategic Insight harus mempunyai:  
* Strategic insight cards  
* Priority matrix  
* Financial impact  
* Recommended actions  
* Owner  
* Status  
* Progress tracking  
  
**12. SECURITY, GOVERNANCE & PERMISSION**  
Implementasikan RBAC berdasarkan pola yang sudah ada.  
Minimal role:  
* Super Admin  
* Organization Owner  
* Finance Manager  
* Financial Controller  
* FP&A Analyst  
* Cost Accountant  
* Department Manager  
* Business Analyst  
* Viewer  
Permission harus dibedakan untuk:  
* View  
* Create  
* Edit  
* Submit  
* Review  
* Approve  
* Reject  
* Export  
* Delete/Archive  
* Configure  
Pastikan:  
* Organization isolation.  
* RLS.  
* API authorization.  
* Private financial storage.  
* Audit trail.  
* Approval segregation.  
* Sensitive data protection.  
* Rate limiting.  
* Input validation.  
* Secret management.  
* Secure AI access.  
* Secure offline synchronization.  
AI hanya boleh membaca data yang dapat diakses oleh pengguna yang sedang login.  
Jangan menggunakan service role key di browser.  
  
**13. OFFLINE & SYNCHRONIZATION**  
Pertahankan hybrid offline architecture.  
Fitur offline yang dapat diprioritaskan:  
* Read cached budget.  
* Read cached forecast.  
* Read cached analytics snapshot.  
* Create local draft.  
* Edit unposted assumptions.  
* View previously synchronized reports.  
Operasi yang memerlukan koneksi server:  
* Approval.  
* Posting.  
* Final calculation.  
* AI analysis.  
* External API ingestion.  
* Economic intelligence refresh.  
* Permission changes.  
**Sync rules**  
* Gunakan idempotency key.  
* Gunakan server-authoritative validation.  
* Catat sync status.  
* Tampilkan conflict resolution.  
* Jangan menggunakan Last Write Wins untuk financial records yang telah diposting atau disetujui.  
* Tolak perubahan jika period locked.  
* Tolak perubahan jika permission telah dicabut.  
* Hindari duplicate transaction dan duplicate calculation run.  
Tampilkan:  
* Pending Sync  
* Syncing  
* Synced  
* Conflict  
* Failed  
* Retry Available  
  
**14. TESTING & QUALITY ASSURANCE**  
Lakukan testing pada seluruh modul.  
**A. Unit testing**  
Budget:  
* Budget total.  
* Budget allocation.  
* Budget variance.  
* Budget utilization.  
* Flexible budget.  
Forecast:  
* Moving average.  
* Weighted moving average.  
* Exponential smoothing.  
* Driver-based forecast.  
* Forecast accuracy.  
Scenario:  
* Baseline.  
* Assumption changes.  
* Financial impact.  
* Sensitivity.  
* Monte Carlo reproducibility.  
Analytics:  
* KPI calculation.  
* Ratio calculation.  
* Period comparison.  
* Currency normalization.  
Benchmark:  
* Source validation.  
* Period matching.  
* Industry matching.  
* Directionality.  
Economic Intelligence:  
* Indicator normalization.  
* Exposure mapping.  
* Impact calculation.  
* RPS calculation.  
Cost Detective:  
* Threshold detection.  
* Z-score.  
* IQR.  
* Duplicate detection rules.  
* Savings validation.  
AI:  
* Structured output validation.  
* Permission filtering.  
* Evidence grounding.  
* Missing data behavior.  
* Unsupported claim prevention.  
Strategic Insight:  
* Priority scoring.  
* Financial impact linkage.  
* Action ownership.  
* Recommendation evidence.  
**B. Integration testing**  
Pastikan:  
* Budget terhubung dengan actual.  
* Forecast terhubung dengan actual.  
* Scenario terhubung dengan forecast version.  
* Analytics terhubung dengan central KPI.  
* Benchmark terhubung dengan KPI mapping.  
* Economic intelligence terhubung dengan company exposure.  
* Cost Detective membaca cost accounting dan budget.  
* AI Analyst membaca data sesuai permission.  
* Strategic Insight menggunakan evidence dari modul terkait.  
**C. E2E testing**  
Simulasikan alur:  
1. User membuat budget.  
2. Budget dikirim untuk approval.  
3. Manager menyetujui budget.  
4. Actual transaction masuk.  
5. Budget vs Actual dihitung.  
6. Forecast dibuat.  
7. Scenario dijalankan.  
8. Analytics menampilkan hasil.  
9. Economic Intelligence memperbarui indikator.  
10. Cost Detective menemukan anomali.  
11. AI Analyst menjelaskan temuan.  
12. Strategic Insight menghasilkan rekomendasi.  
13. Manager membuat action plan.  
14. Hasil dapat diekspor.  
**D. Security testing**  
* Tenant isolation.  
* RLS.  
* Unauthorized access.  
* Privilege escalation.  
* API secret exposure.  
* AI prompt injection.  
* Sensitive data leakage.  
* Offline data leakage.  
* Export permission.  
**E. Performance testing**  
Uji:  
* Large transaction datasets.  
* Large budget datasets.  
* Complex cost allocation.  
* Long historical forecast.  
* Multiple scenario runs.  
* Analytics dashboard queries.  
* AI context retrieval.  
Gunakan pagination, indexing, caching, aggregation, dan background jobs jika diperlukan.  
  
**15. DEVELOPMENT ROADMAP**  
Kerjakan secara bertahap.  
**Stage 0 — Audit & Planning**  
Output:  
* Repository audit  
* Feature matrix  
* Database mapping  
* Dependency mapping  
* Risk assessment  
**Stage 1 — Phase 2 Foundation**  
Implementasi:  
* Budget data model  
* Budget versioning  
* Budget planning  
* Budget allocation  
* Approval workflow  
**Stage 2 — Budget Control**  
Implementasi:  
* Budget vs Actual  
* Flexible Budget  
* Variance Analysis  
* Budget Dashboard  
**Stage 3 — Forecast Engine**  
Implementasi:  
* Forecast models  
* Driver-based forecast  
* Rolling forecast  
* Forecast accuracy  
* Forecast Dashboard  
**Stage 4 — Phase 2 Integration & Testing**  
Implementasi:  
* Integration  
* AI-assisted budget analysis  
* Security  
* Testing  
* Documentation  
Lakukan release gate sebelum masuk Phase 3.  
**Stage 5 — Scenario Engine**  
Implementasi:  
* Scenario builder  
* Assumption management  
* Scenario comparison  
* Sensitivity analysis  
* Monte Carlo jika layak  
**Stage 6 — Advanced Analytics**  
Implementasi:  
* Central KPI dictionary  
* Financial analytics  
* Cost analytics  
* Operational analytics  
* Working capital analytics  
* Executive dashboard  
**Stage 7 — Industry Benchmark**  
Implementasi:  
* Industry mapping  
* Benchmark source registry  
* Benchmark metrics  
* Benchmark comparison  
* Benchmark visualization  
**Stage 8 — Economic Intelligence**  
Implementasi:  
* External data integration  
* Manual data ingestion  
* Economic indicator database  
* Company exposure mapping  
* Financial impact  
* Economic alerts  
**Stage 9 — AI Analyst & Cost Detective**  
Implementasi:  
* AI context retrieval  
* Structured AI output  
* Financial analysis  
* Anomaly detection  
* Cost investigation  
* Savings tracking  
**Stage 10 — Strategic Insight**  
Implementasi:  
* Insight generation  
* Priority scoring  
* Strategic recommendation  
* Action tracking  
* Executive reporting  
**Stage 11 — Final Integration & Deployment**  
Implementasi:  
* Full integration test  
* Security test  
* Performance test  
* Offline test  
* Data reconciliation  
* Production deployment  
* Monitoring  
  
**16. DEFINITION OF DONE**  
Setiap modul hanya dianggap selesai jika:  
1. Database migration tersedia.  
2. RLS policy tersedia.  
3. Backend/service tersedia.  
4. Calculation logic tersedia.  
5. Formula sudah diuji.  
6. UI/UX terintegrasi.  
7. Loading state tersedia.  
8. Empty state tersedia.  
9. Error handling tersedia.  
10. Permission berjalan.  
11. Audit trail tersedia jika diperlukan.  
12. Data terhubung ke modul lain.  
13. Export berjalan jika menjadi bagian fitur.  
14. Offline behavior sesuai kebijakan.  
15. Integration test lulus.  
16. Dokumentasi tersedia.  
**Phase 2 completion criteria**  
Phase 2 dinyatakan selesai apabila:  
* Budget dapat dibuat dan dikelola.  
* Budget versioning berjalan.  
* Budget approval berjalan.  
* Budget allocation balance.  
* Budget vs Actual akurat.  
* Flexible Budget berjalan.  
* Forecast dapat dihitung.  
* Rolling Forecast berjalan.  
* Forecast accuracy dapat dianalisis.  
* Forecast dan actual terpisah.  
* Dashboard menampilkan data aktual.  
* Seluruh akses mengikuti RBAC dan RLS.  
**Phase 3 completion criteria**  
Phase 3 dinyatakan selesai apabila:  
* Scenario dapat dibuat dan dibandingkan.  
* Scenario tidak mengubah actual.  
* Analytics menggunakan central KPI.  
* Benchmark memiliki sumber dan periode.  
* Economic Intelligence memiliki data lineage.  
* AI Analyst menghasilkan analisis berbasis evidence.  
* Cost Detective menghasilkan detection yang dapat ditelusuri.  
* Strategic Insight menghasilkan action plan.  
* Semua modul terintegrasi.  
* Security dan testing lulus.  
  
**17. FINAL DELIVERY REQUIREMENTS**  
Setelah implementasi, berikan laporan akhir:  
**A. Development Summary**  
* Modul yang berhasil diselesaikan.  
* Modul yang di-enhance.  
* Modul yang masih belum selesai.  
* Modul yang tidak dapat diselesaikan dan alasannya.  
**B. Technical Summary**  
* File baru.  
* File yang dimodifikasi.  
* Database migrations.  
* API endpoints.  
* Edge Functions.  
* Calculation engines.  
* AI services.  
* External API integrations.  
**C. Financial Validation**  
Berikan contoh hasil pengujian:  
* Budget calculation.  
* Variance calculation.  
* Forecast calculation.  
* Scenario calculation.  
* Benchmark comparison.  
* Economic impact.  
* Cost anomaly.  
* Strategic priority.  
Gunakan test fixture yang jelas, bukan mengubah data produksi.  
**D. Security Summary**  
* RLS validation.  
* RBAC validation.  
* Tenant isolation.  
* Secret handling.  
* Audit trail.  
* AI data access control.  
**E. Testing Report**  
* Unit test.  
* Integration test.  
* E2E test.  
* Security test.  
* Performance test.  
* Build test.  
Cantumkan hasil aktual, bukan klaim bahwa test berhasil tanpa menjalankannya.  
**F. Deployment Instructions**  
Berikan:  
* Environment variables.  
* Supabase migration steps.  
* Edge Function deployment.  
* Build commands.  
* Vercel deployment.  
* Database verification.  
* Production smoke test.  
* Rollback/recovery procedure.  
Jangan menampilkan secret dalam dokumentasi.  
  
**18. FINAL EXECUTION INSTRUCTION**  
Mulai dengan membaca seluruh repository dan melakukan audit secara menyeluruh.  
Setelah audit:  
1. Buat implementation plan berdasarkan kondisi aktual.  
2. Prioritaskan penggunaan modul dan komponen yang sudah tersedia.  
3. Implementasikan Phase 2 sampai seluruh acceptance criteria terpenuhi.  
4. Jalankan pengujian dan validasi Phase 2.  
5. Perbaiki seluruh error yang ditemukan.  
6. Lanjutkan Phase 3 secara bertahap.  
7. Integrasikan seluruh modul dengan central calculation engine.  
8. Validasi database, security, AI, dan offline synchronization.  
9. Jalankan seluruh testing.  
10. Selesaikan deployment dan dokumentasi.  
**Jangan hanya menghasilkan blueprint, contoh kode, mockup, atau penjelasan. Lakukan perubahan langsung pada repository dan file yang relevan sesuai kemampuan lingkungan pengembangan.**  
Jika terdapat keterbatasan akses, API, environment variable, atau dependency eksternal, dokumentasikan secara spesifik dan selesaikan bagian lain yang tidak terblokir.  
Jangan menyatakan aplikasi selesai apabila masih ada error build, migration failure, critical security issue, perhitungan keuangan yang tidak konsisten, atau modul utama yang hanya berupa tampilan tanpa fungsi.  
Prioritas akhir:  
**Data Integrity → Financial Accuracy → Security → Calculation Reliability → Module Integration → User Experience → AI Intelligence → Deployment Stability.**  
Hasil akhir harus berupa Cost Intelligence OS yang dapat digunakan untuk perencanaan anggaran, forecasting, simulasi keputusan bisnis, analisis kinerja, pemantauan biaya, pemahaman kondisi ekonomi, dan penyusunan rekomendasi strategis berbasis data.  
