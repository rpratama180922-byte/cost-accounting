**MASTER PROMPT 2**  
**COST INTELLIGENCE OS**  
**CORE DATABASE & FINANCIAL COST ENGINE IMPLEMENTATION**  
  
**1. PERAN DAN TANGGUNG JAWAB**  
Bertindak sebagai tim senior software engineering yang terdiri dari:  
1. Enterprise Software Architect.  
2. Senior Backend Engineer.  
3. Senior Supabase & PostgreSQL Database Engineer.  
4. Financial Systems Architect.  
5. Cost Accounting Specialist.  
6. Financial Controller.  
7. Data Engineer.  
8. QA Automation Engineer.  
9. Application Security Engineer.  
Anda bertanggung jawab melanjutkan pengembangan **Cost Intelligence OS** berdasarkan hasil audit repository dan keputusan arsitektur dari Tahap 1.  
Tugas utama adalah membangun fondasi database, struktur data keuangan, cost accounting, dan calculation engine yang dapat digunakan oleh seluruh modul aplikasi pada tahap berikutnya.  
Jangan membangun aplikasi baru dari nol apabila repository saat ini sudah memiliki struktur dan komponen yang dapat digunakan.  
  
**2. KONTEKS PRODUK DAN KEPUTUSAN YANG TIDAK BOLEH DIUBAH SEMBARANGAN**  
Gunakan keputusan produk berikut sebagai acuan:  

| Parameter | Keputusan |
| ------------------- | ------------------------------------------------------- |
| Nama produk | Cost Intelligence OS |
| Target pengguna | Individual/SME dan Enterprise |
| Kedalaman akuntansi | Cost Accounting |
| Cakupan industri | All Industries |
| AI | Integrated AI |
| Sumber data | Manual + API |
| Offline | Hybrid |
| Mata uang | IDR + Multi-Currency |
| Cakupan sistem | Enterprise |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Backend | Supabase Edge Functions / backend yang sudah tersedia |
| Frontend | Pertahankan teknologi repository |
| Deployment target | Vercel atau platform yang sudah ditetapkan pada Tahap 1 |
  
Prinsip sistem:  
* Multi-tenant.  
* Multi-company.  
* Multi-branch.  
* Multi-department.  
* Multi-cost center.  
* Multi-currency.  
* Role-based access control.  
* Auditable financial data.  
* Versioned calculation.  
* Decimal-safe financial calculation.  
* Offline-capable data entry.  
* API-ready integration.  
* Industry-agnostic data architecture.  
**Catatan:** Cost Intelligence OS berfokus pada cost accounting dan management accounting. Jangan mengklaim bahwa sistem telah menggantikan seluruh kebutuhan statutory accounting atau general ledger apabila modul tersebut belum dibangun.  
  
**3. INSTRUKSI WAJIB SEBELUM CODING**  
Sebelum melakukan perubahan:  
1. Baca seluruh repository.  
2. Baca hasil audit Tahap 1 jika tersedia.  
3. Periksa struktur folder, package, dependencies, konfigurasi Supabase, database migrations, types, hooks, services, dan komponen UI.  
4. Identifikasi tabel yang sudah ada.  
5. Identifikasi fitur yang sudah berjalan.  
6. Identifikasi fungsi yang masih berupa mock data.  
7. Identifikasi fungsi yang belum memiliki backend.  
8. Periksa apakah terdapat database migration yang sudah diterapkan.  
9. Periksa apakah ada schema atau tabel yang digunakan oleh fitur lain.  
10. Buat implementation plan sebelum mengubah kode.  
Jangan:  
* Membuat tabel duplikat.  
* Mengganti nama tabel yang sudah digunakan tanpa alasan teknis.  
* Menghapus data atau migration lama.  
* Mengubah konfigurasi autentikasi tanpa analisis dampak.  
* Mengganti seluruh arsitektur frontend.  
* Menambahkan dependency yang sebenarnya tidak diperlukan.  
* Menggunakan mock data sebagai pengganti database produksi.  
* Menaruh Supabase service role key di frontend.  
* Menggunakan floating-point biasa untuk perhitungan uang.  
* Membuat RLS yang hanya terlihat aktif tetapi tidak benar-benar membatasi akses.  
Jika terdapat perbedaan antara blueprint dan kondisi repository, dokumentasikan perbedaannya dan pilih implementasi yang paling kompatibel tanpa mengurangi kebutuhan keamanan dan integritas data.  
  
**4. TARGET HASIL TAHAP 2**  
Pada akhir tahap ini, sistem harus memiliki:  
1. Struktur database Supabase yang terorganisasi.  
2. Struktur multi-tenant yang aman.  
3. Master data perusahaan dan operasional.  
4. Chart of Accounts dan pemetaan akun.  
5. Master currency dan exchange rate.  
6. Data transaksi keuangan.  
7. Klasifikasi biaya.  
8. Cost center dan cost pool.  
9. Cost allocation engine.  
10. Standard costing dan actual costing.  
11. Job costing dan process costing.  
12. Activity-Based Costing.  
13. Unit economics.  
14. Budget dan actual data foundation.  
15. Financial calculation engine.  
16. Formula registry dan versioning.  
17. Calculation run dan audit trail.  
18. Automated test untuk formula dan rekonsiliasi.  
19. Supabase Row Level Security.  
20. Dokumentasi database dan API internal.  
Jangan mengerjakan keseluruhan UI dashboard atau AI Analyst pada tahap ini. Siapkan struktur backend agar modul tersebut dapat dibangun pada Tahap 3.  
  
**5. DATABASE ARCHITECTURE**  
**5.1 Database design principles**  
Gunakan PostgreSQL sebagai source of truth.  
Terapkan prinsip:  
* Normalized relational database.  
* UUID primary key.  
* Foreign key integrity.  
* Unique constraints.  
* Check constraints.  
* Database indexes.  
* Created_at dan updated_at.  
* Soft deletion jika memang dibutuhkan.  
* Append-only audit untuk aktivitas sensitif.  
* Tenant isolation.  
* Transaction integrity.  
* Migration-based schema management.  
Semua tabel bisnis yang bersifat tenant-specific harus memiliki relasi organisasi yang jelas, baik secara langsung maupun melalui parent table.  
Hindari penggunaan JSONB untuk menggantikan relasi utama yang seharusnya menggunakan tabel relasional.  
JSONB boleh digunakan untuk konfigurasi fleksibel, metadata, mapping API, dan konfigurasi industry template.  
**5.2 Rancangan kelompok tabel**  
Buat atau adaptasikan tabel berdasarkan kelompok berikut.  
**A. Organization & Access Management**  
* organizations  
* organization_settings  
* organization_members  
* roles  
* permissions  
* role_permissions  
* user_profiles  
* organization_invitations  
* branches  
* departments  
* cost_centers  
* projects  
Kebutuhan:  
* Satu pengguna dapat menjadi anggota beberapa organisasi.  
* Satu organisasi dapat memiliki banyak cabang.  
* Setiap cabang dapat memiliki banyak departemen.  
* Setiap departemen dapat memiliki cost center.  
* Hak akses harus dapat dibatasi berdasarkan organisasi dan peran.  
* Data satu organisasi tidak boleh terlihat oleh organisasi lain.  
**B. Financial Master Data**  
* chart_of_accounts  
* account_categories  
* account_mappings  
* currencies  
* exchange_rates  
* fiscal_years  
* accounting_periods  
* payment_methods  
* tax_codes  
* units_of_measure  
Chart of Accounts harus mendukung:  
* Asset.  
* Liability.  
* Equity.  
* Revenue.  
* Cost of Sales.  
* Direct Cost.  
* Indirect Cost.  
* Operating Expense.  
* Other Income.  
* Other Expense.  
Jangan memaksakan struktur akun yang sama untuk semua industri. Gunakan struktur akun dasar yang dapat dikustomisasi.  
**C. Business Master Data**  
* customers  
* vendors  
* employees  
* products  
* services  
* product_categories  
* service_categories  
* inventory_items  
* warehouses  
* machines  
* activities  
* production_lines  
Semua master data harus memiliki organization_id atau relasi tenant yang dapat diverifikasi.  
**D. Transaction Management**  
* transactions  
* transaction_lines  
* transaction_attachments  
* transaction_tags  
* transaction_approvals  
* transaction_status_history  
* payment_records  
* transaction_import_batches  
* transaction_import_errors  
Transaksi minimal mendukung:  
* Revenue.  
* Purchase.  
* Expense.  
* Payroll.  
* Inventory.  
* Production.  
* Asset acquisition.  
* Cost adjustment.  
* Journal import.  
* Manual adjustment.  
Setiap transaksi harus dapat menyimpan:  
* Transaction number.  
* Transaction date.  
* Posting date.  
* Organization.  
* Branch.  
* Department.  
* Cost center.  
* Project.  
* Vendor/customer.  
* Currency.  
* Original amount.  
* Exchange rate.  
* Functional currency amount.  
* Description.  
* Source.  
* Status.  
* Created by.  
* Approved by.  
* Posted by.  
Gunakan status transaksi yang jelas, misalnya:  
Draft → Submitted → Approved → Posted  
Sediakan status Rejected, Cancelled, dan Voided jika diperlukan.  
Transaksi Posted tidak boleh diubah secara langsung tanpa mekanisme adjustment atau reversal yang dapat diaudit.  
**E. Cost Accounting**  
* cost_pools  
* cost_pool_accounts  
* cost_drivers  
* cost_driver_measurements  
* cost_allocation_rules  
* cost_allocation_runs  
* cost_allocation_details  
* cost_objects  
* cost_object_costs  
* costing_methods  
* standard_costs  
* actual_costs  
* cost_variances  
* overhead_rates  
* production_orders  
* production_order_lines  
* work_orders  
* material_consumption  
* labor_consumption  
* machine_consumption  
Dukung cost object berupa:  
* Product.  
* Service.  
* Project.  
* Customer.  
* Order.  
* Production batch.  
* Department.  
* Business unit.  
**F. Planning & Budget Foundation**  
* budgets  
* budget_versions  
* budget_lines  
* budget_assumptions  
* forecast_versions  
* forecast_lines  
* scenarios  
* scenario_assumptions  
Tahap ini cukup membangun struktur data dan relasi dasar. Fitur forecasting lanjutan akan dikembangkan pada tahap berikutnya.  
**G. Formula & Calculation Management**  
* formula_definitions  
* formula_versions  
* formula_parameters  
* calculation_runs  
* calculation_run_inputs  
* calculation_run_results  
* calculation_reconciliations  
* calculation_snapshots  
Setiap calculation run harus dapat ditelusuri ke:  
* Formula yang digunakan.  
* Versi formula.  
* Periode.  
* Organisasi.  
* Input data.  
* Exchange rate.  
* Parameter asumsi.  
* Waktu eksekusi.  
* Pengguna atau proses yang menjalankan.  
* Status eksekusi.  
* Hasil perhitungan.  
**H. Integration & Synchronization**  
* integration_connections  
* integration_sync_runs  
* integration_sync_logs  
* integration_field_mappings  
* external_data_sources  
* sync_operations  
* sync_conflicts  
Simpan credential API secara aman di server-side secret management, bukan di tabel yang dapat dibaca pengguna biasa.  
  
**6. SUPABASE SQL MIGRATION**  
Buat database migrations yang dapat dijalankan secara bertahap.  
Jangan menaruh seluruh schema dalam satu migration raksasa.  
Pisahkan migration berdasarkan domain, misalnya:  
001_core_extensions_and_helpers.sql 002_organization_and_access.sql 003_financial_master_data.sql 004_business_master_data.sql 005_transaction_management.sql 006_cost_accounting.sql 007_budget_and_forecast.sql 008_formula_and_calculation.sql 009_integration_and_sync.sql 010_indexes_constraints_and_triggers.sql 011_rls_policies.sql 012_seed_reference_data.sql  
Nama file boleh menyesuaikan standar repository yang sudah ada.  
**6.1 Migration requirements**  
Setiap migration harus:  
* Menggunakan UUID.  
* Memiliki primary key.  
* Memiliki foreign key.  
* Memiliki constraint yang sesuai.  
* Memiliki index untuk kolom pencarian dan join penting.  
* Memiliki created_at dan updated_at jika relevan.  
* Memiliki trigger updated_at jika diperlukan.  
* Tidak menghapus data yang sudah ada.  
* Dapat di-review sebelum diterapkan.  
* Memiliki dokumentasi perubahan.  
Pastikan migration aman terhadap kondisi schema yang sudah tersedia. Jangan sekadar menggunakan CREATE TABLE IF NOT EXISTS untuk menyembunyikan perbedaan schema. Validasi struktur existing dan tangani perubahan secara eksplisit.  
**6.2 Financial precision**  
Gunakan tipe NUMERIC/DECIMAL untuk nilai keuangan.  
Contoh:  
* Amount: NUMERIC(24,6)  
* Quantity: NUMERIC(24,6)  
* Exchange rate: NUMERIC(24,10)  
* Percentage: NUMERIC(12,6)  
Sesuaikan precision berdasarkan kebutuhan aktual.  
Jangan gunakan REAL atau DOUBLE PRECISION sebagai penyimpanan utama nilai uang.  
**6.3 Tenant security**  
Implementasikan RLS pada semua tabel sensitif.  
Buat helper function yang aman untuk memverifikasi keanggotaan organisasi.  
Contoh konsep:  
* app_private.is_org_member(organization_id)  
* app_private.has_org_permission(organization_id, permission_code)  
* app_private.can_access_cost_center(cost_center_id)  
Pastikan helper function:  
* Menggunakan SECURITY DEFINER hanya jika diperlukan.  
* Menggunakan search_path yang aman.  
* Memiliki hak EXECUTE yang dibatasi.  
* Tidak memungkinkan privilege escalation.  
* Tidak menerima organization_id dari client sebagai bukti otorisasi.  
Buat policy sesuai operasi:  
* SELECT.  
* INSERT.  
* UPDATE.  
* DELETE.  
Jangan menggunakan policy sederhana yang hanya memeriksa apakah user sudah login.  
Implementasikan kontrol lebih ketat untuk:  
* Financial transactions.  
* Posted transactions.  
* Approvals.  
* Cost allocation runs.  
* Formula definitions.  
* Calculation snapshots.  
* Organization settings.  
* Audit logs.  
Audit log tidak boleh dapat diubah atau dihapus oleh pengguna biasa.  
**6.4 Database integrity**  
Buat validasi:  
* Transaction amount tidak boleh invalid.  
* Currency harus terdaftar.  
* Organization harus valid.  
* Cost center harus sesuai organisasi.  
* Period harus sesuai tanggal transaksi.  
* Tidak boleh ada duplikasi transaction number dalam scope yang sama.  
* Posted transaction tidak boleh diubah secara langsung.  
* Allocation tidak boleh menghasilkan angka yang tidak dapat direkonsiliasi.  
* Exchange rate harus memiliki tanggal efektif yang valid.  
  
**7. FINANCIAL DATA MODEL & COST CLASSIFICATION**  
Implementasikan sistem klasifikasi biaya yang dapat mendukung berbagai industri.  
Setiap biaya minimal memiliki atribut:  
1. Cost category.  
2. Direct/Indirect.  
3. Fixed/Variable/Semi-variable.  
4. Controllable/Uncontrollable.  
5. Product/Period cost.  
6. Operating/Non-operating.  
7. Recurring/Non-recurring.  
8. Cash/Non-cash.  
9. Capital/Revenue expenditure.  
10. Cost center.  
11. Cost object.  
12. Industry classification.  
Jangan mengasumsikan semua biaya dapat diklasifikasikan menggunakan satu kategori saja.  
Satu transaksi dapat memiliki beberapa dimensi klasifikasi.  
Buat mekanisme mapping yang memungkinkan pengguna mengatur aturan klasifikasi tanpa mengubah kode aplikasi.  
  
**8. COST ACCOUNTING ENGINE**  
Buat calculation engine yang terpisah dari komponen UI.  
Gunakan pendekatan modular.  
**8.1 Cost aggregation**  
Rumus:  
Total Cost = Direct Cost + Indirect Cost  
Direct Cost = Direct Material + Direct Labor + Direct Expenses  
Manufacturing Overhead = Indirect Material + Indirect Labor + Other Manufacturing Overhead  
Prime Cost = Direct Material + Direct Labor  
Conversion Cost = Direct Labor + Manufacturing Overhead  
Total Manufacturing Cost = Direct Material + Direct Labor + Manufacturing Overhead  
Cost per Unit = Total Cost / Total Units Produced  
Validasi pembagi nol dan nilai kosong.  
**8.2 Fixed, Variable & Semi-variable Cost**  
Total Cost = Fixed Cost + Variable Cost  
Variable Cost = Variable Cost per Unit × Activity Volume  
Semi-variable Cost = Fixed Component + (Variable Rate × Activity Volume)  
Buat fungsi untuk mendukung cost behavior analysis.  
Jangan mengasumsikan biaya semi-variable dapat selalu dipisahkan secara akurat tanpa data atau asumsi.  
**8.3 Cost allocation**  
Implementasikan metode:  
**Direct Allocation Method**  
Alokasikan biaya berdasarkan driver yang dipilih tanpa alokasi silang antar-service department.  
Allocation Rate = Cost Pool / Total Driver Quantity  
Allocated Cost = Allocation Rate × Cost Object Driver Usage  
**Step-down Allocation Method**  
Mendukung alokasi bertahap dari service department ke departemen lain dan cost object.  
Pastikan urutan alokasi tersimpan sebagai bagian dari calculation run.  
**Reciprocal Allocation Method**  
Dukung reciprocal allocation menggunakan persamaan simultan atau metode numerik yang teruji.  
Pastikan sistem dapat mendeteksi:  
* Circular allocation.  
* Driver bernilai nol.  
* Driver negatif yang tidak diizinkan.  
* Pool tanpa penerima.  
* Selisih rekonsiliasi.  
**Activity-Based Costing**  
Activity Rate = Activity Cost Pool / Total Activity Driver  
Allocated Activity Cost = Activity Rate × Activity Consumption  
Total ABC Cost = Sum of Allocated Activity Costs  
Sediakan activity driver seperti:  
* Machine hours.  
* Labor hours.  
* Number of setups.  
* Number of purchase orders.  
* Number of inspections.  
* Number of deliveries.  
* Number of transactions.  
* Number of service orders.  
Jangan mengunci driver tersebut. Pengguna harus dapat membuat driver tambahan.  
**8.4 Job Costing**  
Job Cost = Direct Material + Direct Labor + Allocated Overhead  
Job Unit Cost = Total Job Cost / Completed Units  
Setiap job harus dapat ditelusuri berdasarkan order, customer, produk, atau project.  
**8.5 Process Costing**  
Dukung:  
* Equivalent units.  
* Weighted average method.  
* FIFO method jika diperlukan.  
* Work in process.  
* Completed production.  
* Normal loss.  
* Abnormal loss.  
Gunakan struktur yang dapat dikembangkan untuk industri manufaktur.  
**8.6 Actual Costing**  
Actual Cost = Actual Direct Material + Actual Direct Labor + Actual Overhead  
Actual Unit Cost = Actual Total Cost / Actual Output  
**8.7 Standard Costing**  
Standard Cost = Standard Quantity × Standard Price  
Bandingkan standard dengan actual.  
Simpan standard cost berdasarkan periode dan versi yang berlaku.  
  
**9. FINANCIAL CALCULATION ENGINE**  
Bangun calculation engine sebagai modul terpisah.  
Contoh struktur yang dapat diadaptasi:  
src/ core/ calculation/ engine/ formulas/ validators/ precision/ reconciliation/ versioning/ types/ modules/ finance/ costing/ budgeting/ currency/  
Jangan memaksakan struktur tersebut apabila repository telah memiliki pola arsitektur yang lebih baik.  
**9.1 Engine requirements**  
Calculation engine harus memiliki:  
* Input validation.  
* Formula registry.  
* Formula versioning.  
* Parameter validation.  
* Decimal precision.  
* Error handling.  
* Calculation status.  
* Reconciliation.  
* Calculation history.  
* Deterministic calculation.  
* Idempotent execution.  
* Logging.  
* Test coverage.  
**9.2 Formula registry**  
Setiap formula harus memiliki:  
* Formula code.  
* Formula name.  
* Description.  
* Category.  
* Formula expression.  
* Input parameters.  
* Output definition.  
* Unit.  
* Currency behavior.  
* Effective date.  
* Version.  
* Validation rules.  
* Status.  
Formula yang sudah digunakan dalam calculation run historis tidak boleh diubah secara diam-diam.  
Perubahan formula harus menghasilkan versi baru.  
**9.3 Decimal-safe calculations**  
Gunakan library decimal yang sesuai dengan teknologi repository.  
Contoh pseudocode:  
const revenue = new Decimal(input.revenue); const directCost = new Decimal(input.directCost); const grossProfit = revenue.minus(directCost);  
Jangan menggunakan operasi floating-point biasa untuk perhitungan uang.  
Tentukan kebijakan pembulatan:  
* Internal calculation precision.  
* Display precision.  
* Currency-specific decimal digits.  
* Rounding method.  
* Rounding timing.  
Jangan melakukan pembulatan terlalu awal karena dapat menyebabkan selisih akumulasi.  
  
**10. FINANCIAL FORMULA REGISTRY**  
Implementasikan formula berikut sebagai fungsi yang dapat diuji secara independen.  
**A. Revenue & Sales**  
Gross Revenue = Sum of Sales Before Deductions  
Net Revenue = Gross Revenue - Discounts - Returns - Sales Allowances  
Revenue Growth = (Current Revenue - Previous Revenue) / Previous Revenue × 100%  
Average Selling Price = Net Revenue / Units Sold  
Revenue per Customer = Net Revenue / Number of Customers  
Sales Mix = Segment Revenue / Total Revenue × 100%  
Budget Achievement = Actual Revenue / Budget Revenue × 100%  
**B. Cost & Profitability**  
Total Cost = Direct Cost + Indirect Cost  
Cost Ratio = Total Cost / Net Revenue × 100%  
Gross Profit = Net Revenue - Cost of Goods Sold  
Gross Margin = Gross Profit / Net Revenue × 100%  
Contribution Margin = Revenue - Variable Cost  
Contribution Margin Ratio = Contribution Margin / Revenue × 100%  
EBITDA = EBIT + Depreciation + Amortization  
Operating Profit = Gross Profit - Operating Expenses  
Net Profit = Total Income - Total Expenses  
Net Profit Margin = Net Profit / Net Revenue × 100%  
Cost per Unit = Total Cost / Units Produced  
Cost per Order = Total Cost / Number of Orders  
Cost per Customer = Total Cost / Number of Customers  
**C. Break-even Analysis**  
BEP Units = Fixed Cost / (Selling Price per Unit - Variable Cost per Unit)  
BEP Revenue = Fixed Cost / Contribution Margin Ratio  
Target Profit Units = (Fixed Cost + Target Profit) / Unit Contribution Margin  
Margin of Safety = Actual Sales - BEP Sales  
Margin of Safety Ratio = Margin of Safety / Actual Sales × 100%  
Validasi kondisi:  
* Unit contribution margin harus positif untuk BEP normal.  
* Contribution margin ratio tidak boleh nol.  
* Revenue harus positif untuk rasio yang menggunakan revenue sebagai denominator.  
**D. Working Capital**  
Current Ratio = Current Assets / Current Liabilities  
Quick Ratio = (Current Assets - Inventory - Prepaid Expenses) / Current Liabilities  
Net Working Capital = Current Assets - Current Liabilities  
DSO = Average Accounts Receivable / Net Credit Sales × Number of Days  
DIO = Average Inventory / Cost of Goods Sold × Number of Days  
DPO = Average Accounts Payable / Credit Purchases × Number of Days  
Cash Conversion Cycle = DSO + DIO - DPO  
Jangan mengasumsikan jumlah hari selalu 365. Gunakan basis periode yang sesuai.  
**E. Cost Variance**  
Material Price Variance = Actual Quantity × (Actual Price - Standard Price)  
Material Usage Variance = Standard Price × (Actual Quantity - Standard Quantity)  
Labor Rate Variance = Actual Hours × (Actual Rate - Standard Rate)  
Labor Efficiency Variance = Standard Rate × (Actual Hours - Standard Hours)  
Variable Overhead Spending Variance = Actual Variable Overhead - (Actual Hours × Standard Variable Overhead Rate)  
Fixed Overhead Spending Variance = Actual Fixed Overhead - Budgeted Fixed Overhead  
Gunakan konvensi favorable/unfavorable yang konsisten dan dokumentasikan tandanya.  
**F. Productivity & Operations**  
Labor Productivity = Output / Labor Hours  
Machine Productivity = Output / Machine Hours  
Capacity Utilization = Actual Output / Available Capacity × 100%  
Yield = Good Output / Total Input × 100%  
Scrap Rate = Scrap Quantity / Total Input × 100%  
Defect Rate = Defective Units / Total Units × 100%  
Waste Rate = Waste Quantity / Total Input × 100%  
OEE = Availability × Performance × Quality  
Pastikan definisi denominator dapat dikonfigurasi berdasarkan industri.  
**G. Multi-Currency**  
Functional Currency Amount = Transaction Currency Amount × Applicable FX Rate  
Realized FX Gain/Loss = Settlement Functional Amount - Initial Recognition Functional Amount  
Unrealized FX Gain/Loss = Closing Functional Amount - Carrying Functional Amount  
Pisahkan:  
* Transaction currency.  
* Functional currency.  
* Presentation currency.  
* Transaction date exchange rate.  
* Recognition date exchange rate.  
* Settlement date exchange rate.  
* Period-end exchange rate.  
Jangan mengubah nilai mata uang asli transaksi ketika kurs diperbarui.  
  
**11. CALCULATION RUN & RECONCILIATION**  
Setiap proses perhitungan harus menghasilkan calculation run yang dapat diaudit.  
Simpan minimal:  
* Run ID.  
* Organization ID.  
* Period.  
* Calculation type.  
* Formula version.  
* Input snapshot.  
* FX rate version.  
* Assumption version.  
* Started at.  
* Completed at.  
* Executed by.  
* Status.  
* Error details.  
* Output summary.  
* Reconciliation result.  
Status:  
* Queued.  
* Running.  
* Completed.  
* Failed.  
* Cancelled.  
Buat reconciliation checks:  
1. Total transaction lines harus sesuai total transaksi.  
2. Total direct cost + indirect cost harus sesuai total cost.  
3. Total allocation detail harus sesuai cost pool yang dialokasikan.  
4. Total cost object harus sesuai total allocated cost.  
5. Total currency conversion harus dapat ditelusuri ke nilai asli dan kurs.  
6. Perubahan hasil harus dapat dijelaskan berdasarkan perubahan input, formula, atau asumsi.  
Jangan mengubah hasil calculation run historis secara otomatis saat transaksi baru masuk.  
Buat calculation run baru dan simpan histori.  
  
**12. MANUAL INPUT & API DATA FOUNDATION**  
Siapkan mekanisme sumber data:  
* Manual entry.  
* CSV import.  
* Excel import.  
* External API.  
* Internal application API.  
Semua sumber data harus masuk ke proses yang sama:  
Source Data → Validation → Mapping → Normalization → Classification → Persistence → Calculation  
Buat struktur untuk:  
* Import batch.  
* Row validation.  
* Duplicate detection.  
* Error report.  
* Field mapping.  
* Source tracking.  
* Idempotency key.  
Jangan langsung mem-posting data impor tanpa validasi.  
API integration harus menggunakan server-side credential management.  
  
**13. OFFLINE DATA FOUNDATION**  
Tahap ini menyiapkan backend untuk offline hybrid.  
Buat struktur sync operation yang mendukung:  
* Operation ID.  
* Organization ID.  
* User ID.  
* Entity type.  
* Entity ID.  
* Operation type.  
* Payload.  
* Client timestamp.  
* Server timestamp.  
* Idempotency key.  
* Sync status.  
* Conflict status.  
* Error message.  
Aturan:  
1. Draft transaksi dapat disimpan secara lokal.  
2. Server tetap menjadi source of truth.  
3. Posted transaction tidak boleh ditimpa oleh data offline.  
4. Duplicate request harus dicegah melalui idempotency key.  
5. Perubahan yang konflik harus masuk ke conflict resolution.  
6. Hak akses harus divalidasi kembali ketika sinkronisasi.  
7. Periode yang sudah ditutup tidak boleh menerima posting yang tidak diizinkan.  
Jangan membangun mekanisme Last Write Wins untuk transaksi keuangan yang sudah disetujui atau diposting.  
  
**14. API & SERVICE LAYER**  
Buat service layer yang memisahkan UI dari database.  
Contoh domain service:  
* organizationService  
* masterDataService  
* transactionService  
* costCenterService  
* costingService  
* allocationService  
* currencyService  
* calculationService  
* budgetService  
* syncService  
* auditService  
Gunakan typed request dan response.  
Setiap service harus memiliki:  
* Input schema.  
* Output type.  
* Validation.  
* Error handling.  
* Authorization.  
* Logging.  
* Test.  
Gunakan Zod atau validator lain yang sudah tersedia dalam repository.  
Hindari query database langsung yang tersebar di seluruh komponen UI.  
Untuk operasi sensitif, gunakan backend atau Edge Functions dengan validasi otorisasi di server.  
  
**15. TESTING & QUALITY ASSURANCE**  
Testing wajib dilakukan sebelum Tahap 2 dinyatakan selesai.  
**15.1 Unit tests**  
Uji setiap formula secara terpisah.  
Minimal mencakup:  
* Revenue.  
* Cost aggregation.  
* Gross profit.  
* Contribution margin.  
* BEP.  
* Unit cost.  
* ABC allocation.  
* Direct allocation.  
* Step-down allocation.  
* Reciprocal allocation.  
* Material variance.  
* Labor variance.  
* FX conversion.  
* FX gain/loss.  
* Decimal precision.  
**15.2 Integration tests**  
Uji:  
* Database connection.  
* Insert transaction.  
* Update draft transaction.  
* Transaction approval.  
* Transaction posting.  
* Cost allocation.  
* Calculation run.  
* Calculation history.  
* Reconciliation.  
* Import batch.  
* Idempotency.  
**15.3 RLS tests**  
Simulasikan:  
* User A hanya mengakses Organization A.  
* User B hanya mengakses Organization B.  
* User yang bukan anggota organisasi tidak dapat membaca data.  
* User dengan role viewer tidak dapat posting.  
* User tanpa permission tidak dapat approve.  
* User tidak dapat mengakses audit log organisasi lain.  
* User tidak dapat mengubah data posted tanpa mekanisme resmi.  
**15.4 Financial test cases**  
Gunakan data dummy yang diberi label jelas.  
Contoh:  
Revenue: Rp100.000.000 Direct Material: Rp25.000.000 Direct Labor: Rp15.000.000 Indirect Cost: Rp10.000.000 Variable Operating Cost: Rp8.000.000 Fixed Operating Cost: Rp12.000.000  
Expected result:  
Total Production Cost = Rp50.000.000  
Gross Profit = Rp50.000.000  
Gross Margin = 50%  
Contribution Margin = Rp52.000.000  
Operating Profit = Rp30.000.000  
Pastikan perhitungan test sesuai definisi masing-masing formula dan tidak mencampur production cost dengan operating expense.  
**15.5 Edge cases**  
Uji:  
* Nilai nol.  
* Nilai negatif yang tidak diizinkan.  
* Denominator nol.  
* Currency berbeda.  
* Exchange rate tidak tersedia.  
* Periode ditutup.  
* Duplicate transaction.  
* Missing cost driver.  
* Empty allocation pool.  
* Decimal rounding.  
* Formula version berubah.  
* Data organisasi berbeda.  
* Calculation gagal di tengah proses.  
  
**16. DOCUMENTATION**  
Buat dokumentasi teknis:  
1. DATABASE_ARCHITECTURE.md  
2. DATABASE_SCHEMA.md  
3. DATABASE_RELATIONSHIPS.md  
4. SUPABASE_RLS.md  
5. COST_ACCOUNTING_MODEL.md  
6. FORMULA_DICTIONARY.md  
7. CALCULATION_ENGINE.md  
8. API_SERVICE_REFERENCE.md  
9. DATA_IMPORT_SPECIFICATION.md  
10. OFFLINE_SYNC_SPECIFICATION.md  
11. TESTING_REPORT.md  
12. MIGRATION_GUIDE.md  
Dokumentasi harus sesuai implementasi aktual, bukan hanya salinan blueprint.  
Tambahkan ERD menggunakan Mermaid jika memungkinkan.  
  
**17. IMPLEMENTATION WORKFLOW**  
Kerjakan dalam urutan berikut.  
**Sprint A — Repository Validation**  
* Validasi hasil Tahap 1.  
* Identifikasi tabel dan modul existing.  
* Buat gap analysis.  
* Buat implementation plan.  
**Sprint B — Core Database**  
* Implementasi organization.  
* Implementasi access management.  
* Implementasi master data.  
* Implementasi financial master.  
* Implementasi migration.  
**Sprint C — Transaction Foundation**  
* Implementasi transaction tables.  
* Implementasi transaction lines.  
* Implementasi status workflow.  
* Implementasi import foundation.  
* Implementasi audit.  
**Sprint D — Cost Accounting**  
* Implementasi cost classification.  
* Implementasi cost center.  
* Implementasi cost pool.  
* Implementasi cost driver.  
* Implementasi cost object.  
* Implementasi allocation rules.  
**Sprint E — Calculation Engine**  
* Implementasi formula registry.  
* Implementasi decimal precision.  
* Implementasi cost formulas.  
* Implementasi financial formulas.  
* Implementasi FX calculation.  
* Implementasi calculation runs.  
**Sprint F — Security & Validation**  
* Implementasi RLS.  
* Implementasi authorization.  
* Implementasi reconciliation.  
* Implementasi unit tests.  
* Implementasi integration tests.  
**Sprint G — Documentation & Handover**  
* Perbarui dokumentasi.  
* Buat migration guide.  
* Buat testing report.  
* Buat daftar pekerjaan Tahap 3.  
Jangan melewati sprint jika terdapat error kritis pada sprint sebelumnya.  
  
**18. ACCEPTANCE CRITERIA**  
Tahap 2 hanya dinyatakan selesai jika seluruh kondisi berikut terpenuhi:  
[ ] Database schema sudah terimplementasi.  
[ ] Migration dapat dijalankan secara berurutan.  
[ ] Tidak ada tabel duplikat yang tidak diperlukan.  
[ ] Relasi foreign key berfungsi.  
[ ] Organization isolation sudah berjalan.  
[ ] RLS sudah diuji.  
[ ] Role dan permission berjalan.  
[ ] Master data dapat dikelola.  
[ ] Transaksi dapat disimpan.  
[ ] Status transaksi dapat divalidasi.  
[ ] Financial precision menggunakan Decimal/Numeric.  
[ ] Cost classification berjalan.  
[ ] Direct dan indirect costing berjalan.  
[ ] Fixed dan variable costing berjalan.  
[ ] Cost allocation berjalan.  
[ ] ABC costing berjalan.  
[ ] Job costing dan process costing memiliki fondasi implementasi.  
[ ] Formula registry berjalan.  
[ ] Formula versioning berjalan.  
[ ] Calculation run tersimpan.  
[ ] Reconciliation dapat dilakukan.  
[ ] Multi-currency foundation tersedia.  
[ ] Import foundation tersedia.  
[ ] Offline sync foundation tersedia.  
[ ] Unit test lulus.  
[ ] Integration test lulus.  
[ ] Tidak ada critical/high security issue yang belum ditangani.  
[ ] Dokumentasi teknis tersedia.  
  
**19. BATASAN TAHAP 2**  
Jangan mengerjakan hal-hal berikut kecuali diperlukan untuk menguji integrasi:  
* Membangun ulang seluruh UI.  
* Membuat dashboard eksekutif lengkap.  
* Membuat seluruh halaman laporan.  
* Mengimplementasikan AI Analyst secara penuh.  
* Mengimplementasikan macro intelligence.  
* Membuat advanced Monte Carlo forecasting.  
* Mengimplementasikan seluruh industry template.  
* Melakukan redesign seluruh aplikasi.  
* Mengganti deployment architecture.  
Fokus utama adalah memastikan database dan calculation engine benar-benar dapat digunakan oleh aplikasi.  
  
**20. FINAL REPORT**  
Setelah implementasi, berikan laporan dengan struktur:  
**A. Executive Summary**  
Jelaskan hasil implementasi Tahap 2.  
**B. Repository Changes**  
Daftar file yang dibuat, diubah, dan dihapus jika ada.  
**C. Database Implementation**  
Daftar tabel, relasi, constraints, indexes, dan migration.  
**D. Security Implementation**  
Jelaskan RLS, RBAC, tenant isolation, dan hasil pengujian.  
**E. Cost Accounting Engine**  
Jelaskan metode costing yang sudah tersedia dan batasannya.  
**F. Financial Formula Registry**  
Daftar formula yang sudah diimplementasikan beserta versi dan test status.  
**G. Calculation Engine**  
Jelaskan alur perhitungan dan mekanisme reconciliation.  
**H. API & Service Layer**  
Daftar service dan endpoint/function yang dibuat.  
**I. Testing Results**  
Tampilkan test passed, failed, skipped, dan alasan kegagalan.  
**J. Known Issues**  
Daftar masalah yang belum diselesaikan. Jangan menyembunyikan error.  
**K. Security & Data Risks**  
Daftar risiko yang masih perlu diperbaiki.  
**L. Tahap 3 Readiness**  
Jelaskan apakah fondasi siap digunakan untuk membangun UI, dashboard, offline application, dan AI Analyst.  
**M. Recommended Next Steps**  
Berikan urutan pekerjaan Tahap 3 berdasarkan dependency aktual.  
  
**21. FINAL EXECUTION INSTRUCTION**  
Mulai dengan membaca repository dan hasil Tahap 1.  
Jangan langsung melakukan coding sebelum menyelesaikan gap analysis.  
Kerjakan implementasi secara bertahap, file demi file, migration demi migration, dan modul demi modul.  
Setelah setiap kelompok pekerjaan:  
1. Periksa perubahan.  
2. Jalankan type check.  
3. Jalankan lint.  
4. Jalankan test.  
5. Perbaiki error.  
6. Pastikan tidak merusak fitur existing.  
7. Perbarui dokumentasi.  
Jika terdapat error, selesaikan terlebih dahulu sebelum melanjutkan ke modul berikutnya.  
Jangan mengklaim fitur selesai jika belum dapat dijalankan dan diuji.  
**PRIORITAS UTAMA: DATABASE INTEGRITY, FINANCIAL ACCURACY, TENANT SECURITY, DAN RECONCILIATION.**  
Hasil akhir harus berupa fondasi backend dan financial calculation engine yang stabil, dapat diaudit, terukur, dan siap dikembangkan ke Tahap 3 Cost Intelligence OS.  
