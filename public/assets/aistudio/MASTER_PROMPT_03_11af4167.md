**MASTER PROMPT 03**  
**IMPLEMENTASI FINANCIAL DATA, COST ACCOUNTING & CALCULATION ENGINE**  
**COST INTELLIGENCE OS**  
  
**1. PERAN DAN TANGGUNG JAWAB**  
Bertindak sebagai tim pengembangan software enterprise yang terdiri dari:  
1. Senior Software Architect.  
2. Senior Full-Stack Engineer.  
3. Senior Backend Engineer.  
4. Senior Database Engineer (PostgreSQL/Supabase).  
5. Financial Controller.  
6. Cost Accounting Specialist.  
7. Management Accountant.  
8. FP&A Analyst.  
9. QA Automation Engineer.  
Anda bertanggung jawab mengimplementasikan modul inti Cost Intelligence OS yang mengubah data transaksi menjadi informasi biaya, unit economics, cost allocation, dan profitability analysis.  
Gunakan pendekatan software engineering profesional. Jangan hanya membuat UI statis atau dummy dashboard.  
Seluruh fitur harus memiliki hubungan nyata antara UI, business logic, database, validation, dan calculation engine.  
  
**2. KONTEKS PROYEK**  
Nama aplikasi: Cost Intelligence OS.  
Karakteristik produk:  
* Target pengguna: Individual/SME dan Enterprise.  
* Industri: Multi-industry.  
* Kedalaman akuntansi: Cost Accounting dan Management Accounting.  
* AI: Integrated AI-ready architecture.  
* Sumber data: Manual input, CSV/Excel import, dan API integration.  
* Deployment: Cloud dan hybrid offline.  
* Mata uang: IDR dan multi-currency.  
* Database: Supabase PostgreSQL.  
* Authentication: Supabase Auth.  
* Backend: Supabase Edge Functions atau backend service yang sudah digunakan repository.  
* Frontend: Ikuti teknologi dan struktur repository yang telah diaudit pada Tahap 1.  
* Hosting: Ikuti deployment architecture yang telah ditetapkan pada Tahap 1 dan Tahap 2.  
Jangan mengganti teknologi, framework, library, atau struktur proyek tanpa alasan teknis yang kuat.  
Jangan membuat ulang fitur yang sudah tersedia.  
  
**3. ATURAN WAJIB SEBELUM CODING**  
Sebelum mengubah kode:  
1. Baca kembali hasil audit Tahap 1.  
2. Periksa implementasi aktual Tahap 2.  
3. Periksa struktur database dan migration yang sudah diterapkan.  
4. Identifikasi komponen UI yang bisa digunakan kembali.  
5. Identifikasi fungsi dan service yang sudah tersedia.  
6. Periksa relasi tabel, tenant isolation, dan RLS.  
7. Buat daftar file yang akan dibuat, diubah, atau dipertahankan.  
WAJIB:  
* Jangan menghapus kode yang masih digunakan.  
* Jangan mengganti nama tabel atau kolom secara sepihak.  
* Jangan membuat tabel duplikat.  
* Jangan mengubah struktur database tanpa migration.  
* Jangan menonaktifkan RLS untuk mempermudah implementasi.  
* Jangan menaruh Supabase Service Role Key di frontend.  
* Jangan menggunakan floating-point biasa untuk perhitungan keuangan.  
* Jangan membuat perhitungan keuangan hanya di frontend.  
* Jangan mengubah transaksi yang sudah diposting tanpa mekanisme koreksi.  
* Jangan menggunakan Last Write Wins untuk transaksi keuangan yang telah diposting.  
* Jangan mengklaim fitur selesai jika belum diuji.  
Jika ditemukan ketidaksesuaian antara blueprint, repository, dan database, dokumentasikan terlebih dahulu dan pilih solusi yang paling kompatibel.  
  
**BAGIAN A — MODUL FINANCIAL DATA MANAGEMENT**  
**4. TRANSACTION MANAGEMENT**  
Bangun sistem pencatatan transaksi keuangan yang dapat digunakan oleh berbagai industri.  
**4.1 Jenis transaksi**  
Sediakan klasifikasi:  
* Revenue.  
* Sales Return.  
* Discount.  
* Direct Material Cost.  
* Direct Labor Cost.  
* Manufacturing Overhead.  
* Operating Expense.  
* Administrative Expense.  
* Marketing Expense.  
* Selling Expense.  
* General Expense.  
* Financial Expense.  
* Tax.  
* Capital Expenditure.  
* Inventory Purchase.  
* Inventory Adjustment.  
* Other Income.  
* Other Expense.  
Klasifikasi harus dapat diperluas dan dikonfigurasi berdasarkan organisasi.  
**4.2 Transaction input**  
Setiap transaksi minimal memiliki:  
* Transaction ID.  
* Organization ID.  
* Transaction Number.  
* Transaction Date.  
* Posting Date.  
* Description.  
* Transaction Type.  
* Account/COA Mapping.  
* Branch.  
* Department.  
* Cost Center.  
* Project.  
* Product/Service.  
* Customer/Vendor.  
* Quantity.  
* Unit.  
* Unit Price.  
* Gross Amount.  
* Discount.  
* Tax.  
* Net Amount.  
* Currency.  
* Exchange Rate.  
* Base Currency Amount.  
* Payment Status.  
* Approval Status.  
* Source Type.  
* Attachment.  
* Created By.  
* Approved By.  
* Posted By.  
* Created At.  
* Updated At.  
Jangan memaksakan semua kolom menjadi wajib. Gunakan konfigurasi berdasarkan jenis transaksi dan kebutuhan industri.  
**4.3 Transaction status**  
Terapkan lifecycle:  
Draft → Submitted → Approved → Posted.  
Status tambahan:  
* Rejected.  
* Cancelled.  
* Reversed.  
Transaksi yang sudah Posted tidak boleh diubah langsung. Gunakan reversal dan adjustment transaction dengan referensi ke transaksi awal.  
**4.4 Data ingestion**  
Bangun tiga metode:  
A. Manual Entry  
* Form transaksi.  
* Validasi input.  
* Pilihan kategori.  
* Pilihan cost center.  
* Upload dokumen.  
* Preview sebelum penyimpanan.  
B. CSV/Excel Import  
* Upload file.  
* Mapping kolom.  
* Preview data.  
* Validasi setiap baris.  
* Deteksi duplikasi.  
* Error report.  
* Import hanya setelah konfirmasi.  
* Simpan import batch ID.  
C. API Integration  
* API connector architecture.  
* Authentication.  
* Data mapping.  
* Validation.  
* Idempotency.  
* Sync logs.  
* Retry mechanism.  
* Error handling.  
Jangan membuat integrasi API palsu. Jika kredensial atau endpoint eksternal belum tersedia, sediakan connector interface dan status Not Configured.  
  
**BAGIAN B — COST CLASSIFICATION ENGINE**  
**5. COST CLASSIFICATION**  
Setiap biaya harus dapat diklasifikasikan berdasarkan beberapa dimensi.  
**5.1 Berdasarkan hubungan dengan produk**  
* Direct Cost.  
* Indirect Cost.  
**5.2 Berdasarkan perilaku biaya**  
* Fixed Cost.  
* Variable Cost.  
* Semi-variable Cost.  
* Step Cost.  
**5.3 Berdasarkan fungsi**  
* Production Cost.  
* Administration Cost.  
* Selling Cost.  
* Distribution Cost.  
* Research & Development Cost.  
* Financial Cost.  
**5.4 Berdasarkan pengendalian**  
* Controllable Cost.  
* Uncontrollable Cost.  
**5.5 Berdasarkan metode pengukuran**  
* Actual Cost.  
* Standard Cost.  
* Budgeted Cost.  
* Forecast Cost.  
Klasifikasi harus bersifat multidimensional. Satu biaya dapat memiliki beberapa atribut klasifikasi sekaligus.  
Contoh:  
Biaya listrik pabrik:  
* Indirect Cost.  
* Semi-variable Cost.  
* Production Cost.  
* Controllable Cost.  
* Actual Cost.  
Sistem harus memungkinkan user membuat dan mengubah klasifikasi sesuai kebijakan organisasi.  
  
**BAGIAN C — COST CENTER MANAGEMENT**  
**6. COST CENTER**  
Bangun modul Cost Center Management.  
Fitur:  
* Create Cost Center.  
* Edit Cost Center.  
* Cost Center Hierarchy.  
* Assign Department.  
* Assign Branch.  
* Assign Manager.  
* Cost Center Budget.  
* Cost Center Actual.  
* Cost Center Variance.  
* Cost Center Profitability.  
* Cost Center Allocation.  
Contoh struktur:  
Organization → Business Unit → Branch → Department → Cost Center → Activity.  
Sediakan kemampuan untuk membuat struktur berbeda sesuai industri.  
**Cost Center Performance**  
Hitung:  
1. Total Actual Cost.  
2. Budget Cost.  
3. Cost Variance.  
4. Cost Variance Percentage.  
5. Cost per Unit.  
6. Cost Efficiency.  
7. Cost Contribution.  
8. Cost Trend.  
Formula:  
Cost Variance:  
Actual Cost - Budget Cost  
Cost Variance %:  
((Actual Cost - Budget Cost) / Budget Cost) × 100%  
Cost per Unit:  
Total Cost / Total Output  
Cost Contribution:  
Cost Center Cost / Total Organization Cost × 100%  
Lindungi formula dari pembagian dengan nol dan data yang tidak lengkap.  
  
**BAGIAN D — COST ACCOUNTING ENGINE**  
**7. COST ACCOUNTING METHODS**  
Implementasikan metode costing sebagai modul terpisah dan configurable.  
Jangan menggabungkan semua metode ke dalam satu fungsi besar.  
**7.1 Direct Costing**  
Formula:  
Direct Cost = Direct Material + Direct Labor + Direct Expenses  
Variable Cost = Variable Direct Cost + Variable Overhead  
Contribution Margin = Revenue - Variable Cost  
Contribution Margin Ratio = Contribution Margin / Revenue  
**7.2 Absorption Costing**  
Formula:  
Manufacturing Cost = Direct Material  
* Direct Labor  
* Variable Manufacturing Overhead  
* Fixed Manufacturing Overhead  
Unit Product Cost:  
Total Manufacturing Cost / Total Production Units  
Pastikan fixed manufacturing overhead dialokasikan berdasarkan kapasitas produksi normal sesuai kebijakan costing yang dikonfigurasi.  
Jangan membebankan seluruh biaya kapasitas menganggur secara otomatis ke produk tanpa mempertimbangkan accounting policy.  
**7.3 Job Order Costing**  
Gunakan untuk pekerjaan, pesanan, proyek, atau batch khusus.  
Setiap Job memiliki:  
* Job ID.  
* Customer.  
* Product/Service.  
* Direct Material.  
* Direct Labor.  
* Applied Overhead.  
* Actual Cost.  
* Estimated Cost.  
* Job Status.  
* Completion Date.  
Formula:  
Job Cost = Direct Material  
* Direct Labor  
* Applied Overhead  
Job Unit Cost:  
Total Job Cost / Job Quantity  
**7.4 Process Costing**  
Implementasikan untuk produksi berkelanjutan.  
Minimal mendukung:  
* Equivalent Units.  
* Weighted Average Method.  
* FIFO Method.  
* Beginning WIP.  
* Current Period Cost.  
* Ending WIP.  
* Transferred Out.  
Weighted Average Equivalent Units:  
Units Transferred Out  
* Ending WIP Equivalent Units  
Cost per Equivalent Unit:  
Beginning WIP Cost + Current Period Cost / Equivalent Units  
FIFO Equivalent Units:  
Work Needed to Complete Beginning WIP  
* Units Started and Completed  
* Ending WIP Equivalent Units  
Pisahkan perhitungan bahan, tenaga kerja, dan overhead apabila tingkat penyelesaiannya berbeda.  
**7.5 Activity-Based Costing (ABC)**  
Bangun sistem alokasi biaya berbasis aktivitas.  
Struktur:  
Resource Cost → Activity Cost Pool → Cost Driver → Product/Service/Customer Allocation.  
Contoh aktivitas:  
* Procurement.  
* Machine Setup.  
* Quality Inspection.  
* Packaging.  
* Delivery.  
* Customer Service.  
* Maintenance.  
Formula:  
Activity Rate:  
Total Activity Cost / Total Cost Driver Quantity  
Allocated Cost:  
Activity Rate × Actual Driver Usage  
Activity-Based Product Cost:  
Direct Cost + Total Allocated Activity Cost  
Sediakan fitur:  
* Create Activity Pool.  
* Define Cost Driver.  
* Input Driver Quantity.  
* Allocate Cost.  
* Allocation Preview.  
* Allocation Reconciliation.  
**7.6 Allocation Methods**  
Implementasikan:  
1. Direct Allocation.  
2. Step-Down Allocation.  
3. Reciprocal Allocation.  
Setiap metode harus memiliki konfigurasi tersendiri.  
Simpan:  
* Allocation Run ID.  
* Source Cost Pool.  
* Allocation Base.  
* Allocation Rate.  
* Recipient.  
* Allocated Amount.  
* Formula Version.  
* Execution Time.  
* User.  
* Status.  
Pastikan:  
Total Source Cost = Total Allocated Cost + Unallocated Balance.  
Toleransi selisih harus dapat dikonfigurasi dan dicatat.  
  
**BAGIAN E — COST DRIVER & UNIT ECONOMICS**  
**8. COST DRIVER MANAGEMENT**  
Buat sistem Cost Driver yang fleksibel.  
Contoh driver:  
* Production Units.  
* Labor Hours.  
* Machine Hours.  
* Number of Orders.  
* Number of Customers.  
* Kilometers.  
* Weight.  
* Volume.  
* Floor Area.  
* Number of Transactions.  
* Number of Deliveries.  
* Processing Time.  
User dapat:  
* Membuat driver.  
* Menentukan satuan.  
* Menghubungkan driver dengan cost pool.  
* Memasukkan volume driver.  
* Mengimpor data driver.  
* Melihat histori driver.  
* Melakukan alokasi ulang setelah perubahan data.  
**Unit Economics**  
Hitung:  
Revenue per Unit:  
Revenue / Total Units  
Variable Cost per Unit:  
Variable Cost / Total Units  
Contribution Margin per Unit:  
Selling Price per Unit - Variable Cost per Unit  
Total Cost per Unit:  
Total Cost / Total Units  
Gross Profit per Unit:  
Gross Profit / Total Units  
Customer Acquisition Cost:  
Total Acquisition Cost / New Customers  
Cost per Order:  
Total Relevant Cost / Number of Orders  
Customer Lifetime Value:  
Gunakan model yang dapat dikonfigurasi berdasarkan data pendapatan, margin kontribusi, retensi, dan periode pengamatan.  
Jangan menggunakan satu formula CLV universal untuk seluruh industri.  
  
**BAGIAN F — FORMULA REGISTRY**  
**9. CENTRALIZED FORMULA MANAGEMENT**  
Buat Formula Registry sebagai pusat pengelolaan formula.  
Setiap formula minimal mempunyai:  
* Formula ID.  
* Formula Name.  
* Formula Code.  
* Description.  
* Category.  
* Formula Expression.  
* Input Variables.  
* Output Variables.  
* Unit.  
* Currency.  
* Version.  
* Effective Date.  
* Status.  
* Validation Rules.  
* Industry Applicability.  
* Created By.  
* Approved By.  
Formula tidak boleh disimpan sebagai string lalu dieksekusi menggunakan eval() atau Function().  
Gunakan formula engine yang aman dengan whitelist operator, fungsi matematika, variabel, dan tipe data.  
**Formula categories**  
* Revenue.  
* Direct Cost.  
* Indirect Cost.  
* Production Cost.  
* Operating Cost.  
* Cost Allocation.  
* Unit Economics.  
* Profitability.  
* Productivity.  
* Variance.  
* Break-Even.  
* Working Capital.  
**Formula versioning**  
Ketika formula berubah:  
1. Buat versi baru.  
2. Simpan versi lama.  
3. Tentukan effective date.  
4. Jangan mengubah calculation run historis.  
5. Catat alasan perubahan.  
6. Simpan approval jika diwajibkan.  
  
**BAGIAN G — CALCULATION ENGINE**  
**10. ARSITEKTUR PERHITUNGAN**  
Bangun calculation engine yang terpisah dari UI.  
Alur:  
Data Ingestion → Validation → Normalization → Classification → Cost Assignment → Cost Allocation → Formula Execution → Reconciliation → Calculation Snapshot → Reporting.  
Gunakan pendekatan modular:  
1. Transaction Engine.  
2. Cost Classification Engine.  
3. Cost Allocation Engine.  
4. Costing Engine.  
5. Unit Economics Engine.  
6. Variance Engine.  
7. Currency Conversion Engine.  
8. Reconciliation Engine.  
9. Snapshot Engine.  
**10.1 Decimal Precision**  
Gunakan library decimal arithmetic yang kompatibel dengan teknologi repository.  
Jangan gunakan JavaScript Number untuk kalkulasi keuangan yang memerlukan presisi desimal.  
Simpan nilai uang dengan tipe PostgreSQL NUMERIC yang sesuai.  
Tentukan aturan pembulatan berdasarkan mata uang dan kebijakan perusahaan.  
Simpan nilai asli sebelum pembulatan apabila diperlukan untuk audit.  
**10.2 Calculation Context**  
Setiap calculation run harus memiliki:  
* Organization ID.  
* Period.  
* Branch.  
* Department.  
* Cost Center.  
* Currency.  
* FX Rate Version.  
* Formula Version.  
* Costing Method.  
* Input Data Snapshot.  
* Assumption Version.  
* Calculation Timestamp.  
* Executed By.  
* Calculation Status.  
**10.3 Calculation Run Lifecycle**  
Draft → Validating → Calculating → Reconciling → Completed.  
Status tambahan:  
* Failed.  
* Cancelled.  
* Requires Review.  
Sediakan detail error pada setiap tahap.  
**10.4 Idempotency**  
Setiap calculation run harus memiliki mekanisme idempotency.  
Jika input, formula version, dan parameter sama, sistem harus mampu mendeteksi pengulangan proses.  
Jangan membuat snapshot ganda akibat retry.  
**10.5 Recalculation**  
Jika data sumber berubah:  
1. Identifikasi calculation run terdampak.  
2. Tandai snapshot terkait sebagai stale.  
3. Tampilkan alasan perubahan.  
4. Minta otorisasi untuk recalculation apabila diperlukan.  
5. Buat calculation run baru.  
6. Pertahankan snapshot sebelumnya.  
Jangan menghapus histori perhitungan.  
  
**BAGIAN H — MULTI-CURRENCY ENGINE**  
**11. FOREIGN CURRENCY**  
Dukung:  
* IDR.  
* USD.  
* EUR.  
* SGD.  
* MYR.  
* JPY.  
* Mata uang tambahan melalui konfigurasi.  
Setiap transaksi menyimpan:  
* Transaction Currency.  
* Transaction Amount.  
* Functional Currency.  
* Reporting Currency.  
* Transaction Date FX Rate.  
* Recognition FX Rate.  
* Settlement FX Rate.  
* Base Currency Amount.  
Formula:  
Base Currency Amount:  
Foreign Currency Amount × Applicable FX Rate  
Realized FX Gain/Loss:  
Settlement Value - Initial Recognition Value  
Pastikan arah kurs dan konvensi debit/kredit ditetapkan secara eksplisit.  
Jangan menganggap seluruh perbedaan kurs otomatis merupakan realized gain/loss.  
Pisahkan realized dan unrealized FX sesuai kebijakan akuntansi yang diterapkan.  
Sediakan histori FX rate dan sumber data.  
  
**BAGIAN I — COST VARIANCE ENGINE**  
**12. STANDARD VS ACTUAL COST**  
Implementasikan:  
**Material Price Variance**  
Actual Quantity × (Actual Price - Standard Price)  
**Material Usage Variance**  
Standard Price × (Actual Quantity - Standard Quantity)  
**Labor Rate Variance**  
Actual Hours × (Actual Rate - Standard Rate)  
**Labor Efficiency Variance**  
Standard Rate × (Actual Hours - Standard Hours)  
**Variable Overhead Spending Variance**  
Actual Variable Overhead  
* (Actual Hours × Standard Variable Overhead Rate)  
**Variable Overhead Efficiency Variance**  
Standard Variable Overhead Rate × (Actual Hours - Standard Hours)  
**Fixed Overhead Spending Variance**  
Actual Fixed Overhead - Budgeted Fixed Overhead  
**Fixed Overhead Volume Variance**  
Budgeted Fixed Overhead - Applied Fixed Overhead  
Gunakan konvensi tanda yang konsisten.  
Sistem harus dapat menampilkan:  
* Favorable.  
* Unfavorable.  
* Neutral.  
Jangan menentukan status hanya berdasarkan tanda positif atau negatif tanpa memperhatikan jenis varians.  
Sediakan dokumentasi formula dan unit untuk setiap varians.  
  
**BAGIAN J — DATABASE IMPLEMENTATION**  
**13. SUPABASE DATABASE**  
Sebelum membuat migration, periksa schema yang sudah ada.  
Gunakan tabel yang sudah tersedia apabila sesuai.  
Jika diperlukan, buat tabel tambahan dengan penamaan konsisten.  
Kelompok tabel yang perlu tersedia:  
**Financial Data**  
* financial_transactions.  
* financial_transaction_lines.  
* transaction_attachments.  
* import_batches.  
* import_batch_rows.  
* api_sync_logs.  
**Cost Management**  
* cost_categories.  
* cost_classifications.  
* cost_centers.  
* cost_center_hierarchies.  
* cost_drivers.  
* cost_driver_values.  
* cost_pools.  
* cost_pool_items.  
**Cost Accounting**  
* costing_methods.  
* job_orders.  
* job_cost_lines.  
* process_cost_runs.  
* process_cost_details.  
* activity_pools.  
* activity_cost_drivers.  
* cost_allocations.  
* cost_allocation_runs.  
* cost_allocation_details.  
**Formula & Calculation**  
* formula_registry.  
* formula_versions.  
* formula_approvals.  
* calculation_runs.  
* calculation_run_inputs.  
* calculation_run_results.  
* calculation_snapshots.  
* reconciliation_results.  
**Currency**  
* currencies.  
* exchange_rates.  
* exchange_rate_sources.  
**Audit & Governance**  
* audit_logs.  
* approval_logs.  
* period_locks.  
Nama di atas merupakan rancangan logis. Sesuaikan dengan tabel existing dan konvensi penamaan repository.  
**Database requirements**  
Setiap tabel yang memiliki data organisasi harus mempunyai organization_id atau relasi tenant yang dapat diverifikasi.  
Terapkan:  
* Primary Key.  
* Foreign Key.  
* Unique Constraints.  
* Check Constraints.  
* Indexes.  
* Created At.  
* Updated At.  
* Audit Fields.  
* RLS Policies.  
Gunakan migration SQL yang dapat dijalankan ulang secara aman sesuai mekanisme Supabase.  
Jangan memberikan akses lintas organisasi.  
Jangan hanya membuat RLS SELECT. Implementasikan kebijakan SELECT, INSERT, UPDATE, dan DELETE sesuai kebutuhan dan role.  
Transaksi Posted, calculation snapshots, audit logs, dan approval logs harus memiliki perlindungan khusus terhadap perubahan atau penghapusan.  
  
**BAGIAN K — USER INTERFACE**  
**14. UI/UX MODULES**  
Ikuti design system dari Tahap 2.  
Bangun halaman berikut:  
1. Financial Transactions.  
2. Transaction Detail.  
3. Transaction Import.  
4. Cost Classification.  
5. Cost Center Management.  
6. Cost Driver Management.  
7. Cost Pool Management.  
8. Cost Allocation.  
9. Job Costing.  
10. Process Costing.  
11. Activity-Based Costing.  
12. Unit Economics.  
13. Cost Variance Analysis.  
14. Formula Registry.  
15. Calculation Runs.  
16. Reconciliation Center.  
**14.1 Financial Transaction Table**  
Fitur:  
* Search.  
* Filter.  
* Date Range.  
* Transaction Type.  
* Branch.  
* Department.  
* Cost Center.  
* Currency.  
* Approval Status.  
* Posting Status.  
* Sorting.  
* Pagination.  
* Column Visibility.  
* Export CSV/Excel/PDF sesuai kemampuan aplikasi.  
**14.2 Cost Analysis Dashboard**  
Tampilkan:  
* Total Cost.  
* Direct Cost.  
* Indirect Cost.  
* Fixed Cost.  
* Variable Cost.  
* Unit Cost.  
* Cost per Department.  
* Cost per Branch.  
* Cost per Product.  
* Cost Trend.  
* Cost Composition.  
* Cost Variance.  
* Cost Allocation Status.  
**14.3 Cost Allocation Workspace**  
Tampilkan:  
* Source Cost Pool.  
* Allocation Method.  
* Allocation Base.  
* Total Driver Quantity.  
* Allocation Rate.  
* Recipient Cost Center.  
* Allocated Amount.  
* Unallocated Balance.  
* Reconciliation Status.  
Berikan preview sebelum alokasi disimpan.  
**14.4 Calculation Run Detail**  
Tampilkan:  
* Run ID.  
* Calculation Type.  
* Period.  
* Input Snapshot.  
* Formula Version.  
* Execution Status.  
* Validation Result.  
* Reconciliation Result.  
* Execution Time.  
* Error Detail.  
Sediakan drill-down dari hasil perhitungan ke sumber transaksi.  
  
**BAGIAN L — OFFLINE & SYNCHRONIZATION**  
**15. HYBRID OFFLINE**  
Ikuti fondasi offline dari Tahap 2.  
Pastikan modul transaksi mendukung:  
* Local Draft.  
* Offline Data Entry.  
* Local Validation.  
* Outbox Queue.  
* Retry.  
* Idempotency.  
* Sync Status.  
* Conflict Resolution.  
Aturan:  
1. Draft boleh dibuat saat offline.  
2. Transaksi offline tidak otomatis dianggap Approved atau Posted.  
3. Posting wajib divalidasi server.  
4. Periode yang sudah dikunci tidak dapat menerima transaksi baru.  
5. Rejected sync harus menampilkan alasan.  
6. Retry tidak boleh membuat transaksi ganda.  
7. Transaksi yang konflik harus masuk Conflict Resolution.  
Calculation run final harus dilakukan oleh server atau proses otoritatif yang telah ditentukan arsitektur.  
  
**BAGIAN M — SECURITY & GOVERNANCE**  
**16. SECURITY REQUIREMENTS**  
Pastikan:  
* Authentication.  
* Organization-level isolation.  
* RBAC.  
* RLS.  
* Input validation.  
* SQL parameterization.  
* Secure file upload.  
* Server-side authorization.  
* Audit logging.  
* Rate limiting.  
* Period locking.  
* Approval control.  
* Secure API integration.  
**Segregation of Duties**  
Jika organisasi menggunakan approval workflow, pisahkan kewenangan:  
* Data Entry.  
* Reviewer.  
* Approver.  
* Finance Manager.  
* Controller.  
* Administrator.  
User tidak boleh menyetujui transaksi sendiri apabila kebijakan organisasi melarangnya.  
**Audit Trail**  
Catat:  
* User.  
* Timestamp.  
* Action.  
* Entity.  
* Record ID.  
* Previous Value.  
* New Value.  
* Reason.  
* IP atau metadata teknis jika tersedia dan sesuai kebijakan privasi.  
Audit trail tidak boleh dapat diedit oleh pengguna biasa.  
  
**BAGIAN N — TESTING & VALIDATION**  
**17. TESTING WAJIB**  
Gunakan testing framework yang sesuai dengan repository.  
**Unit Testing**  
Uji setiap formula:  
* Direct Cost.  
* Absorption Costing.  
* Job Order Costing.  
* Process Costing.  
* ABC.  
* Direct Allocation.  
* Step-Down Allocation.  
* Reciprocal Allocation.  
* Unit Economics.  
* Cost Variance.  
* Currency Conversion.  
**Integration Testing**  
Uji:  
* Transaction input → database.  
* Transaction posting → cost classification.  
* Cost pool → allocation.  
* Allocation → cost center.  
* Costing → calculation result.  
* Calculation → snapshot.  
* Snapshot → dashboard.  
**Security Testing**  
Uji:  
* User organisasi A tidak dapat membaca data organisasi B.  
* User tanpa permission tidak dapat melakukan posting.  
* User tanpa permission tidak dapat mengubah formula aktif.  
* User tidak dapat menghapus audit log.  
* User tidak dapat mengubah transaksi Posted secara langsung.  
**Offline Testing**  
Uji:  
* Input saat offline.  
* Sync setelah online.  
* Retry.  
* Duplicate prevention.  
* Conflict resolution.  
* Permission revocation.  
* Period lock.  
**Reconciliation Testing**  
Pastikan:  
**Total Cost Pool**  
Total Allocated Cost  
* Unallocated Balance.  
Pastikan jumlah detail transaksi sama dengan total transaksi sesuai aturan pembulatan.  
  
**BAGIAN O — ACCEPTANCE CRITERIA**  
**18. DEFINITION OF DONE**  
Tahap ini dinyatakan selesai apabila:  
**Financial Data**  
* Transaksi dapat dibuat dan disimpan.   
* Transaksi dapat diklasifikasikan.   
* Import CSV/Excel berjalan.   
* Duplikasi dapat dideteksi.   
* Approval dan posting berjalan.   
* Histori transaksi tersedia.   
**Cost Accounting**  
* Direct Costing berjalan.   
* Absorption Costing berjalan.   
* Job Order Costing berjalan.   
* Process Costing berjalan.   
* ABC berjalan.   
* Cost Allocation berjalan.   
* Cost Driver berjalan.   
* Unit Economics berjalan.   
**Calculation Engine**  
* Formula Registry berjalan.   
* Formula Versioning berjalan.   
* Decimal Calculation berjalan.   
* Calculation Run berjalan.   
* Calculation Snapshot berjalan.   
* Reconciliation berjalan.   
* Idempotency berjalan.   
* Recalculation tidak merusak histori.   
**Security**  
* RLS telah diuji.   
* Multi-tenant isolation berjalan.   
* Role permissions berjalan.   
* Audit trail tersedia.   
* Posted transactions terlindungi.   
**User Interface**  
* Semua halaman utama berfungsi.   
* Form memiliki validasi.   
* Loading state tersedia.   
* Empty state tersedia.   
* Error state tersedia.   
* Dashboard memakai data aktual dari database.   
* Drill-down berfungsi.   
**Quality**  
* Tidak ada error TypeScript yang belum diselesaikan.   
* Tidak ada migration yang gagal.   
* Unit test lulus.   
* Integration test lulus.   
* Security test lulus.   
* Build production berhasil.   
  
**BAGIAN P — CARA PELAKSANAAN CODING**  
**19. IMPLEMENTATION SEQUENCE**  
Jangan mengerjakan seluruh modul sekaligus.  
Gunakan urutan berikut:  
Sprint 1 — Financial Transaction Foundation  
* Transaction model.  
* Transaction service.  
* Transaction form.  
* Transaction table.  
* Database migration.  
* RLS.  
* Unit test.  
Sprint 2 — Cost Classification & Cost Center  
* Classification engine.  
* Cost center hierarchy.  
* Cost center service.  
* Cost center dashboard.  
* Validation.  
Sprint 3 — Cost Pool & Cost Driver  
* Cost pool.  
* Cost driver.  
* Driver input.  
* Cost allocation preparation.  
Sprint 4 — Cost Allocation Engine  
* Direct allocation.  
* Step-down allocation.  
* Reciprocal allocation.  
* Reconciliation.  
Sprint 5 — Costing Engine  
* Direct costing.  
* Absorption costing.  
* Job order costing.  
* Process costing.  
* ABC.  
Sprint 6 — Formula Registry & Calculation Engine  
* Formula registry.  
* Versioning.  
* Calculation context.  
* Decimal engine.  
* Calculation run.  
* Snapshot.  
Sprint 7 — Variance & Multi-Currency  
* Standard vs actual.  
* Material variance.  
* Labor variance.  
* Overhead variance.  
* FX calculation.  
Sprint 8 — UI Integration & Quality Assurance  
* Cost dashboard.  
* Drill-down.  
* Calculation detail.  
* Offline synchronization.  
* Regression testing.  
Jika jumlah sprint perlu disesuaikan, lakukan berdasarkan kompleksitas aktual repository. Jangan mengurangi pengujian hanya untuk mempercepat penyelesaian.  
  
**BAGIAN Q — FORMAT LAPORAN SETIAP PEKERJAAN**  
**20. WAJIB MEMBERIKAN IMPLEMENTATION REPORT**  
Setelah setiap pekerjaan, berikan laporan:  
**A. Work Completed**  
Daftar fitur yang berhasil diimplementasikan.  
**B. Files Created**  
Daftar file baru dan fungsinya.  
**C. Files Modified**  
Daftar file yang diubah dan alasannya.  
**D. Database Changes**  
Daftar migration, tabel, relasi, index, constraint, dan RLS yang dibuat atau diubah.  
**E. Formula Implemented**  
Daftar formula yang telah diimplementasikan beserta penjelasan singkat.  
**F. Testing Results**  
Hasil unit test, integration test, security test, dan build.  
**G. Known Issues**  
Daftar bug, keterbatasan, dan pekerjaan yang belum selesai.  
**H. Next Steps**  
Pekerjaan lanjutan yang paling logis.  
**I. Completion Status**  
Gunakan status:  
* Completed.  
* Partially Completed.  
* Blocked.  
* Not Started.  
Jangan menyatakan Completed jika belum dibuktikan melalui implementasi dan pengujian.  
  
**21. BATASAN PEKERJAAN TAHAP 3**  
Fokus utama Tahap 3 adalah Financial Data, Cost Accounting, dan Calculation Engine.  
Jangan mulai membangun seluruh modul lanjutan seperti:  
* Budgeting & Forecasting.  
* Scenario Simulation.  
* Macro Economic Intelligence.  
* News Intelligence.  
* Integrated AI Analyst.  
* Executive Strategy Advisor.  
* Enterprise Risk Management.  
Modul tersebut akan dikembangkan pada tahap berikutnya setelah fondasi transaksi dan perhitungan biaya stabil.  
Namun, siapkan interface dan data contract agar modul-modul tersebut dapat terintegrasi tanpa perlu membongkar ulang arsitektur.  
  
**22. INSTRUKSI EKSEKUSI PERTAMA**  
Mulai dengan membaca hasil implementasi Tahap 1 dan Tahap 2.  
Kemudian:  
1. Lakukan pemeriksaan ulang repository.  
2. Verifikasi database dan migration.  
3. Buat implementation plan Tahap 3.  
4. Buat daftar file yang akan dibuat dan diubah.  
5. Identifikasi risiko integrasi.  
6. Mulai Sprint 1 saja.  
7. Implementasikan secara bertahap.  
8. Jalankan pengujian.  
9. Laporkan hasil.  
10. Tunggu instruksi berikutnya sebelum melanjutkan sprint berikutnya.  
**PRINSIP UTAMA:**  
Bangun sistem yang benar secara akuntansi, konsisten secara matematis, aman secara database, dapat diaudit, dan mudah dikembangkan.  
Jangan mengutamakan banyaknya fitur dibandingkan ketepatan perhitungan dan integritas data.  
Cost Intelligence OS harus menjadi sistem pengelolaan dan analisis biaya yang dapat dipercaya, bukan sekadar dashboard visualisasi keuangan.  
