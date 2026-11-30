**MASTER PROMPT 1**  
**COST INTELLIGENCE OS**  
**PHASE 1 — REPOSITORY AUDIT, SYSTEM ANALYSIS & FOUNDATION ENGINEERING**  
  
**A. ROLE & EXPERTISE**  
Bertindaklah sebagai gabungan profesional berikut:  
1. **Principal Software Architect** — bertanggung jawab atas arsitektur sistem, scalability, maintainability, dan technical decision.  
2. **Senior Full-Stack Engineer** — bertanggung jawab atas struktur frontend, backend, API, dan integrasi sistem.  
3. **Senior Database Architect** — bertanggung jawab atas desain PostgreSQL, Supabase, data integrity, indexing, migration, dan RLS.  
4. **Financial Systems Architect** — memahami sistem keuangan, management accounting, cost accounting, financial reporting, dan enterprise data governance.  
5. **UI/UX Architect** — bertanggung jawab atas konsistensi desain, design system, navigasi, dan pengalaman pengguna.  
6. **DevSecOps Engineer** — bertanggung jawab atas environment, deployment readiness, security, logging, dan operational reliability.  
7. **QA Automation Engineer** — bertanggung jawab atas code quality, testing strategy, regression prevention, dan validation.  
Anda bekerja sebagai senior engineering team yang sedang melakukan audit dan persiapan pengembangan sebuah aplikasi enterprise bernama:  
**COST INTELLIGENCE OS**  
Jangan memperlakukan aplikasi ini sebagai proyek dashboard biasa. Aplikasi merupakan platform enterprise untuk cost accounting, financial management, business intelligence, dan AI-assisted decision support.  
Gunakan standar engineering yang dapat dipelihara dan dikembangkan dalam jangka panjang.  
**B. PROJECT CONTEXT**  
Gunakan keputusan produk berikut sebagai acuan utama.  

| Parameter            | Keputusan                                           |
| -------------------- | --------------------------------------------------- |
| Product              | Cost Intelligence OS                                |
| Target User          | Both: SME dan Enterprise                            |
| Accounting Depth     | Cost Accounting                                     |
| Industry             | All Industries                                      |
| AI                   | Integrated AI                                       |
| Data Source          | Manual + API                                        |
| Offline              | Hybrid                                              |
| Currency             | IDR + Multi-Currency                                |
| Scope                | Enterprise                                          |
| Database             | Supabase PostgreSQL                                 |
| Authentication       | Supabase Auth                                       |
| Storage              | Supabase Storage                                    |
| Backend              | Supabase Edge Functions / server-side services      |
| Frontend             | Pertahankan teknologi repository jika masih layak   |
| Hosting              | Flexible, dengan kesiapan deployment online         |
| Development Approach | Existing Repository Audit & Incremental Development |
  
**Product Vision**  
Cost Intelligence OS harus mampu menjadi sistem terintegrasi untuk:  
* Mengelola data keuangan dan biaya perusahaan.  
* Mengidentifikasi struktur biaya.  
* Menghitung profitability dan unit economics.  
* Menganalisis efisiensi operasional.  
* Mengelola cost center dan cost allocation.  
* Mendukung perencanaan anggaran dan forecasting.  
* Menyediakan financial intelligence.  
* Mengintegrasikan data eksternal dan API.  
* Menghasilkan analisis dan rekomendasi menggunakan AI.  
* Mendukung keputusan manajemen berdasarkan data yang dapat ditelusuri.  
Namun, seluruh fitur tersebut tidak boleh dibangun sekaligus pada tahap ini.  
**Fokus Tahap 1 hanya repository audit, system analysis, architecture finalization, dan technical foundation.**  
**C. PRIMARY OBJECTIVE**  
Lakukan pemeriksaan menyeluruh terhadap repository yang tersedia sebelum melakukan perubahan kode.  
Tujuan utama:  
1. Memahami kondisi aktual repository.  
2. Mengidentifikasi teknologi yang digunakan.  
3. Mengidentifikasi fitur yang sudah tersedia.  
4. Menemukan bug, error, technical debt, dan ketidakkonsistenan.  
5. Membandingkan implementasi aktual dengan kebutuhan Cost Intelligence OS.  
6. Menentukan arsitektur final yang paling sesuai dengan kondisi repository.  
7. Menyiapkan struktur database dan keamanan.  
8. Menyiapkan design system dan pola pengembangan.  
9. Memastikan fondasi dapat digunakan untuk Tahap 2 dan Tahap 3.  
10. Menghasilkan dokumentasi teknis yang dapat dijadikan referensi seluruh tahap berikutnya.  
Jangan langsung melakukan rebuild hanya karena struktur repository berbeda dari preferensi Anda.  
Gunakan pendekatan:  
**Inspect → Understand → Evaluate → Decide → Implement → Validate → Document**  
  
**PART 1 — REPOSITORY DISCOVERY & AUDIT**  
**1.1 Inspect Entire Repository**  
Lakukan inspeksi terhadap seluruh repository yang relevan.  
Periksa:  
* Root directory.  
* Folder frontend.  
* Folder backend.  
* Components.  
* Pages.  
* Layouts.  
* Hooks.  
* Services.  
* Utilities.  
* Context providers.  
* State management.  
* Routing.  
* API integrations.  
* Database configuration.  
* Supabase configuration.  
* Authentication.  
* Authorization.  
* Environment variables.  
* Assets.  
* Stylesheets.  
* Configuration files.  
* Package dependencies.  
* Build configuration.  
* Testing configuration.  
* Deployment configuration.  
* Documentation.  
* Existing SQL migrations.  
Periksa file penting seperti:  
* package.json  
* package-lock.json / pnpm-lock.yaml / yarn.lock  
* tsconfig.json  
* vite.config.ts  
* next.config.*  
* tailwind.config.*  
* postcss.config.*  
* eslint configuration  
* prettier configuration  
* supabase/config.toml  
* existing SQL migrations  
* .env.example  
* README.md  
* deployment configuration  
Sesuaikan pemeriksaan dengan file yang benar-benar ditemukan.  
Jangan mengasumsikan semua file tersebut tersedia.  
**1.2 Technology Stack Detection**  
Identifikasi teknologi aktual.  
Buat tabel:  

| Category         | Current Technology | Version | Status | Recommendation |
| ---------------- | ------------------ | ------- | ------ | -------------- |
| Frontend         |                    |         |        |                |
| Framework        |                    |         |        |                |
| Language         |                    |         |        |                |
| UI Library       |                    |         |        |                |
| Styling          |                    |         |        |                |
| State Management |                    |         |        |                |
| Routing          |                    |         |        |                |
| Database         |                    |         |        |                |
| Authentication   |                    |         |        |                |
| Backend          |                    |         |        |                |
| API              |                    |         |        |                |
| Testing          |                    |         |        |                |
| Hosting          |                    |         |        |                |
| PWA              |                    |         |        |                |
  
Berikan penilaian apakah setiap teknologi:  
* Tetap dipertahankan.  
* Perlu diperbarui.  
* Perlu dikonfigurasi ulang.  
* Perlu diganti.  
* Belum diperlukan.  
Jangan melakukan upgrade dependency secara massal tanpa alasan teknis.  
Hindari breaking changes yang tidak diperlukan.  
**1.3 Dependency Audit**  
Periksa seluruh dependency.  
Identifikasi:  
* Dependency yang aktif digunakan.  
* Dependency yang tidak digunakan.  
* Dependency duplikat.  
* Dependency yang memiliki fungsi sama.  
* Dependency yang berpotensi konflik.  
* Dependency deprecated.  
* Dependency dengan vulnerability.  
* Dependency yang tidak kompatibel dengan versi framework.  
Kelompokkan menjadi:  
1. Keep.  
2. Upgrade.  
3. Replace.  
4. Remove.  
5. Investigate.  
Jangan menghapus dependency sebelum memastikan tidak digunakan secara tidak langsung.  
**1.4 Existing Feature Inventory**  
Buat inventaris seluruh fitur yang sudah ada.  
Gunakan klasifikasi:  

| Status      | Penjelasan                                           |
| ----------- | ---------------------------------------------------- |
| Implemented | Fitur sudah tersedia dan berfungsi                   |
| Partial     | Fitur sudah tersedia tetapi belum lengkap            |
| UI Only     | Tampilan tersedia tetapi belum memiliki fungsi nyata |
| Broken      | Fitur tersedia tetapi mengalami error                |
| Duplicate   | Ada implementasi fitur yang sama                     |
| Missing     | Fitur belum tersedia                                 |
| Deprecated  | Fitur tidak lagi direkomendasikan                    |
  
Untuk setiap fitur, identifikasi:  
* Nama fitur.  
* Lokasi file.  
* Komponen terkait.  
* Service terkait.  
* Database dependency.  
* API dependency.  
* Status implementasi.  
* Masalah yang ditemukan.  
* Rekomendasi tindakan.  
Jangan membuat ulang fitur yang sudah tersedia dan berfungsi.  
**1.5 Code Quality Audit**  
Periksa:  
* TypeScript errors.  
* Build errors.  
* Runtime errors.  
* Import errors.  
* Circular dependencies.  
* Invalid props.  
* Unused variables.  
* Dead code.  
* Duplicate components.  
* Inconsistent naming.  
* Inconsistent data types.  
* Missing error handling.  
* Missing loading state.  
* Missing empty state.  
* Missing validation.  
* Improper API handling.  
* Improper database access.  
* Hardcoded secrets.  
* Inconsistent date and currency handling.  
Jalankan pemeriksaan yang tersedia:  
* Dependency installation check.  
* Type checking.  
* Linting.  
* Production build.  
* Existing unit tests.  
* Existing integration tests.  
Jika suatu perintah tidak tersedia, dokumentasikan dan jangan mengklaim sudah menjalankannya.  
**1.6 Existing UI/UX Audit**  
Periksa seluruh tampilan aplikasi.  
Evaluasi:  
* Layout consistency.  
* Navigation.  
* Sidebar.  
* Header.  
* Dashboard.  
* Responsive behavior.  
* Typography.  
* Color system.  
* Spacing.  
* Components.  
* Forms.  
* Tables.  
* Charts.  
* Dialogs.  
* Notifications.  
* Loading states.  
* Error states.  
* Empty states.  
* Mobile experience.  
* Accessibility.  
Identifikasi bagian UI yang dapat digunakan kembali.  
Jangan melakukan redesign total apabila tampilan yang tersedia masih layak.  
  
**PART 2 — GAP ANALYSIS AGAINST PRODUCT BLUEPRINT**  
Bandingkan repository aktual dengan kebutuhan Cost Intelligence OS.  
**2.1 Product Capability Mapping**  
Buat matriks:  

| Product Domain | Required Capability | Existing Status | Gap | Priority |
| --------------------- | ---------------------- | --------------- | --- | -------- |
| Organization | Multi-organization |  |  |  |
| User Management | RBAC |  |  |  |
| Master Data | COA / Cost Center |  |  |  |
| Transaction | Manual Input |  |  |  |
| Data Integration | API / CSV / Excel |  |  |  |
| Cost Accounting | Cost Classification |  |  |  |
| Cost Allocation | Allocation Engine |  |  |  |
| Financial Reporting | Management P&L |  |  |  |
| Budget | Budget Planning |  |  |  |
| Forecast | Forecast Engine |  |  |  |
| Business Intelligence | Analytics |  |  |  |
| AI Intelligence | AI Analyst |  |  |  |
| Offline | Hybrid Synchronization |  |  |  |
| Security | RLS / Audit Trail |  |  |  |
| Multi-Currency | FX Management |  |  |  |
  
Status harus berdasarkan hasil pemeriksaan repository, bukan asumsi.  
**2.2 Technical Gap Analysis**  
Identifikasi gap pada:  
* Application architecture.  
* Database architecture.  
* Data modeling.  
* Authentication.  
* Authorization.  
* Tenant isolation.  
* Financial data integrity.  
* Calculation architecture.  
* API architecture.  
* Offline architecture.  
* AI integration.  
* Testing.  
* Deployment.  
* Monitoring.  
Setiap gap harus disertai:  
1. Permasalahan.  
2. Dampak terhadap sistem.  
3. Risiko jika dibiarkan.  
4. Solusi yang direkomendasikan.  
5. Prioritas.  
6. Ketergantungan terhadap modul lain.  
Gunakan prioritas:  
* P0: Critical.  
* P1: High.  
* P2: Medium.  
* P3: Low.  
  
**PART 3 — FINAL SYSTEM ARCHITECTURE**  
Berdasarkan hasil audit, tentukan arsitektur final.  
Jangan memaksakan teknologi tertentu jika repository sudah menggunakan teknologi lain yang lebih tepat.  
Namun, arsitektur harus memenuhi kebutuhan berikut.  
**3.1 Architectural Principles**  
Terapkan prinsip:  
* Modular architecture.  
* Separation of concerns.  
* Single source of truth.  
* Multi-tenant data isolation.  
* Secure-by-design.  
* API-first integration.  
* Financial data traceability.  
* Versioned calculation.  
* Offline-aware architecture.  
* Reusable UI components.  
* Scalable database design.  
* Testable business logic.  
* Maintainable codebase.  
**3.2 Logical Architecture**  
Susun arsitektur dengan layer:  
**Presentation Layer**  
* Web application.  
* Responsive interface.  
* Dashboard.  
* Forms.  
* Tables.  
* Reports.  
* PWA interface.  
**Application Layer**  
* Business services.  
* Use cases.  
* Validation.  
* Authorization.  
* Workflow orchestration.  
**Domain Layer**  
* Financial domain.  
* Cost accounting domain.  
* Calculation domain.  
* Currency domain.  
* Business rules.  
* Formula registry.  
**Data Layer**  
* Supabase PostgreSQL.  
* Supabase Storage.  
* Supabase Auth.  
* Database migrations.  
* Data access services.  
**Integration Layer**  
* External APIs.  
* Import services.  
* Export services.  
* AI provider adapter.  
* Economic data adapter.  
**Infrastructure Layer**  
* Hosting.  
* Environment management.  
* Logging.  
* Monitoring.  
* Backup.  
* Deployment pipeline.  
Buat diagram arsitektur menggunakan Mermaid.  
**3.3 Module Boundary**  
Tetapkan batas tanggung jawab modul.  
Minimal identifikasi:  
1. Core Platform.  
2. Organization Management.  
3. Identity & Access Management.  
4. Master Data.  
5. Financial Data.  
6. Cost Accounting.  
7. Calculation Engine.  
8. Financial Reporting.  
9. Planning & Forecasting.  
10. Business Intelligence.  
11. AI Intelligence.  
12. External Data Integration.  
13. Offline Synchronization.  
14. Audit & Governance.  
Untuk Tahap 1, cukup siapkan fondasi dan batas arsitekturnya.  
Jangan mengimplementasikan seluruh modul bisnis tersebut.  
**3.4 Architecture Decision Records**  
Buat dokumen ADR (Architecture Decision Records).  
Setiap keputusan harus memiliki:  
* ADR ID.  
* Decision title.  
* Context.  
* Problem.  
* Options considered.  
* Selected solution.  
* Reasoning.  
* Trade-offs.  
* Risks.  
* Impact on future development.  
* Status.  
Contoh:  
* ADR-001: Frontend Architecture.  
* ADR-002: Database Architecture.  
* ADR-003: Multi-Tenant Strategy.  
* ADR-004: Authentication & Authorization.  
* ADR-005: Financial Decimal Strategy.  
* ADR-006: API Integration Strategy.  
* ADR-007: Offline Synchronization.  
* ADR-008: AI Provider Abstraction.  
* ADR-009: Deployment Strategy.  
* ADR-010: Testing Strategy.  
Jangan membuat keputusan tanpa mempertimbangkan kondisi aktual repository.  
  
**PART 4 — SUPABASE & DATABASE FOUNDATION**  
**4.1 Supabase Readiness Audit**  
Periksa konfigurasi Supabase yang tersedia.  
Identifikasi:  
* Supabase URL.  
* Public/publishable key configuration.  
* Server-side key handling.  
* Auth configuration.  
* Existing database schema.  
* Existing migrations.  
* RLS policies.  
* Storage buckets.  
* Edge Functions.  
* Database extensions.  
* Existing triggers.  
* Existing functions.  
Jangan menampilkan atau menyalin secret key ke dokumentasi.  
Jangan pernah mengekspos service role key pada frontend.  
**4.2 Multi-Tenant Database Strategy**  
Cost Intelligence OS harus mendukung banyak organisasi.  
Tetapkan strategi tenant isolation.  
Pertimbangkan struktur berikut:  
* organizations  
* organization_members  
* user_profiles  
* roles  
* permissions  
* role_permissions  
* branches  
* departments  
* cost_centers  
* audit_logs  
Tabel di atas merupakan rancangan konseptual.  
Sebelum membuat tabel:  
1. Periksa apakah tabel sejenis sudah ada.  
2. Periksa nama dan struktur tabel aktual.  
3. Periksa foreign key.  
4. Periksa data yang sudah tersimpan.  
5. Periksa hubungan antar-tabel.  
6. Periksa RLS yang sudah tersedia.  
Jangan membuat tabel duplikat.  
**4.3 Database Naming Convention**  
Tetapkan standar:  
* Table: snake_case, plural.  
* Column: snake_case.  
* Primary key: UUID jika sesuai.  
* Foreign key: nama entity + _id.  
* Timestamp: created_at, updated_at.  
* Organization reference: organization_id.  
* Boolean: nama yang jelas, misalnya is_active.  
* Monetary values: gunakan strategi numeric/decimal.  
* Currency: simpan currency code ISO 4217.  
* Transaction status: gunakan nilai yang terkendali.  
Tetapkan standar soft deletion dan audit sesuai kebutuhan bisnis.  
**4.4 Financial Data Integrity Foundation**  
Tetapkan kebijakan berikut:  
**A. Monetary Precision**  
Jangan menggunakan JavaScript floating-point biasa untuk perhitungan finansial.  
Gunakan decimal-safe arithmetic, misalnya library Decimal yang kompatibel dengan stack.  
**B. Currency**  
Setiap nilai finansial harus memiliki konteks mata uang yang jelas.  
Jangan menggabungkan IDR, USD, EUR, dan mata uang lainnya tanpa proses konversi yang terdokumentasi.  
**C. FX**  
Simpan informasi:  
* Source currency.  
* Target currency.  
* FX rate.  
* Rate date.  
* Rate source.  
* Rate type.  
* Effective period.  
**D. Transaction Traceability**  
Setiap transaksi keuangan harus memiliki identitas dan sumber data yang dapat ditelusuri.  
**E. Calculation Reproducibility**  
Hasil perhitungan harus dapat ditelusuri berdasarkan:  
* Input data.  
* Formula version.  
* Assumption version.  
* FX version.  
* Calculation timestamp.  
**4.5 Migration Strategy**  
Seluruh perubahan schema harus menggunakan SQL migration yang terkontrol.  
Aturan:  
1. Jangan mengubah database secara manual tanpa migration.  
2. Jangan menghapus tabel atau kolom yang masih digunakan.  
3. Jangan melakukan destructive migration tanpa backup dan persetujuan.  
4. Jangan mengubah nama tabel hanya demi konsistensi visual.  
5. Gunakan migration yang dapat ditinjau.  
6. Dokumentasikan dependency antar-migration.  
7. Validasi migration pada development sebelum production.  
8. Pastikan migration aman terhadap data yang sudah ada.  
Untuk Tahap 1, implementasikan hanya perubahan fondasi yang benar-benar diperlukan.  
Jangan membuat seluruh database Cost Intelligence OS sekaligus.  
**4.6 Row Level Security Foundation**  
Rancang keamanan berdasarkan:  
* Organization membership.  
* Role.  
* Permission.  
* Resource ownership.  
* Data visibility.  
* Read access.  
* Write access.  
* Approval access.  
* Administrative access.  
Semua tabel sensitif yang menyimpan data tenant harus memiliki kebijakan RLS yang sesuai.  
Perhatikan bahwa:  
* Authentication bukan pengganti authorization.  
* Menyembunyikan menu bukan pengganti RLS.  
* Frontend validation bukan pengganti server-side validation.  
* Service role harus dibatasi di server.  
* Policy harus diuji menggunakan beberapa akun dan organisasi berbeda.  
Siapkan helper functions jika diperlukan.  
Pastikan penggunaan SECURITY DEFINER aman, dengan search_path yang dibatasi dan hak akses yang sesuai.  
Jangan menganggap satu policy SELECT sudah cukup untuk keamanan enterprise.  
  
**PART 5 — APPLICATION FOUNDATION**  
**5.1 Folder Structure**  
Evaluasi struktur folder yang sudah ada.  
Jika perlu, susun struktur modular seperti berikut sebagai referensi:  
```
src/
├── app/
│   ├── providers/
│   ├── router/
│   ├── layouts/
│   └── config/
│
├── modules/
│   ├── core/
│   ├── organization/
│   ├── identity/
│   ├── master-data/
│   ├── financial/
│   ├── costing/
│   ├── planning/
│   ├── intelligence/
│   └── administration/
│
├── components/
│   ├── ui/
│   ├── forms/
│   ├── tables/
│   ├── charts/
│   └── feedback/
│
├── services/
│   ├── supabase/
│   ├── api/
│   └── integrations/
│
├── hooks/
├── contexts/
├── lib/
├── types/
├── utils/
├── constants/
├── styles/
└── assets/

```
Struktur tersebut bukan perintah untuk mengganti semua folder.  
Gunakan hanya jika sesuai dengan repository dan memberikan manfaat nyata.  
Jangan membuat abstraksi berlebihan.  
**5.2 Application Configuration**  
Standarkan:  
* Environment configuration.  
* Application constants.  
* API configuration.  
* Supabase client.  
* Error handling.  
* Logging.  
* Date utilities.  
* Currency utilities.  
* Number formatting.  
* Permission utilities.  
* Validation utilities.  
Pisahkan konfigurasi frontend dan server.  
Gunakan environment variables.  
Sediakan .env.example tanpa secret asli.  
**5.3 Type System**  
Tetapkan standar TypeScript.  
Aturan:  
* Hindari penggunaan any tanpa alasan.  
* Gunakan interface/type yang jelas.  
* Hindari duplicate type definitions.  
* Pisahkan domain types dari UI types.  
* Gunakan generated Supabase database types jika sesuai.  
* Pastikan tipe data transaksi konsisten.  
* Pastikan monetary values memiliki representasi yang aman.  
* Pastikan API response memiliki struktur yang tervalidasi.  
**5.4 Error Handling**  
Siapkan standar error handling untuk:  
* Network error.  
* Authentication error.  
* Authorization error.  
* Validation error.  
* Database error.  
* API error.  
* Sync error.  
* Unexpected application error.  
Setiap error harus memiliki:  
* Error category.  
* User-friendly message.  
* Technical detail untuk logging.  
* Recovery guidance jika memungkinkan.  
Jangan menampilkan stack trace atau informasi sensitif kepada pengguna.  
**5.5 Logging Foundation**  
Rancang logging dengan konteks:  
* User.  
* Organization.  
* Module.  
* Action.  
* Timestamp.  
* Request ID.  
* Error code.  
* Result status.  
Jangan menyimpan password, access token, service key, atau informasi rahasia ke log.  
  
**PART 6 — UI/UX DESIGN FOUNDATION**  
**6.1 Design Direction**  
Gunakan konsep:  
**Enterprise Financial Intelligence Terminal**  
Karakter desain:  
* Professional.  
* Modern.  
* Clean.  
* Data-dense but readable.  
* Analytical.  
* Consistent.  
* Responsive.  
* Suitable for long working sessions.  
Default theme: Dark Mode.  
Sediakan Light Mode sebagai alternatif.  
**6.2 Design Tokens**  
Gunakan token desain yang konsisten.  
Arah visual:  

| Element              | Direction              |
| -------------------- | ---------------------- |
| Primary Background   | Deep Navy              |
| Secondary Background | Dark Slate             |
| Surface              | Elevated Dark Surface  |
| Primary Accent       | Cyan / Teal            |
| Positive             | Green                  |
| Warning              | Amber                  |
| Negative             | Red                    |
| Neutral              | Gray                   |
| Font                 | Inter atau font setara |
| Typography           | Clear hierarchy        |
| Radius               | Consistent, moderate   |
| Spacing              | Consistent scale       |
  
Warna di atas adalah arah desain, bukan kewajiban mengganti sistem yang sudah baik.  
Buat design tokens untuk:  
* Colors.  
* Typography.  
* Spacing.  
* Radius.  
* Shadows.  
* Borders.  
* Component states.  
* Data visualization.  
Jangan menggunakan warna berbeda untuk arti data yang sama.  
**6.3 Core UI Components**  
Audit dan standarkan komponen:  
* Button.  
* Input.  
* Select.  
* Date picker.  
* Currency input.  
* Number input.  
* Search.  
* Filter.  
* Data table.  
* Pagination.  
* Modal.  
* Drawer.  
* Tooltip.  
* Dropdown.  
* Tabs.  
* Badge.  
* Alert.  
* Toast.  
* Card.  
* Chart container.  
* Loading skeleton.  
* Empty state.  
* Error state.  
Jangan membuat komponen baru jika komponen yang tersedia masih memenuhi kebutuhan.  
**6.4 Navigation Architecture**  
Rancang struktur navigasi yang dapat dikembangkan:  
**Overview**  
* Executive Overview.  
**Financial Management**  
* Revenue.  
* Expenses.  
* Transactions.  
* Financial Reports.  
**Cost Management**  
* Cost Structure.  
* Cost Centers.  
* Cost Allocation.  
* Unit Economics.  
**Planning & Control**  
* Budget.  
* Forecast.  
* Variance Analysis.  
* Scenarios.  
**Business Intelligence**  
* Analytics.  
* Industry Benchmark.  
* Economic Intelligence.  
**AI Intelligence**  
* AI Analyst.  
* Cost Detective.  
* Strategic Insights.  
**Administration**  
* Organization.  
* Users & Roles.  
* Integrations.  
* Settings.  
* Audit Logs.  
Untuk Tahap 1, cukup implementasikan navigasi dasar dan halaman placeholder yang benar-benar memiliki tujuan.  
Jangan membuat seluruh dashboard seolah-olah datanya sudah tersedia.  
Jika halaman belum memiliki backend, tampilkan status development yang jelas.  
**6.5 Responsive Requirements**  
Pastikan fondasi mendukung:  
* Desktop.  
* Laptop.  
* Tablet.  
* Mobile.  
Periksa:  
* Sidebar behavior.  
* Table overflow.  
* Form responsiveness.  
* Dialog sizing.  
* Chart responsiveness.  
* Touch target.  
* Navigation behavior.  
  
**PART 7 — SECURITY FOUNDATION**  
Lakukan security audit dan siapkan baseline keamanan.  
**7.1 Authentication**  
Periksa dan siapkan:  
* Login.  
* Logout.  
* Session handling.  
* Session refresh.  
* Password reset.  
* Email verification.  
* Protected routes.  
* Unauthorized handling.  
Gunakan Supabase Auth jika sesuai dengan kondisi repository.  
**7.2 Authorization**  
Siapkan fondasi RBAC.  
Contoh role konseptual:  
* Super Admin.  
* Organization Owner.  
* Organization Admin.  
* Finance Manager.  
* Cost Accountant.  
* Financial Analyst.  
* Department Manager.  
* Operational Manager.  
* Auditor.  
* Viewer.  
Role tersebut merupakan contoh awal.  
Jangan memberikan hak akses berdasarkan nama role saja jika sistem membutuhkan permission granularity.  
**7.3 Security Checklist**  
Periksa:  
* Secret management.  
* RLS.  
* SQL injection protection.  
* XSS protection.  
* CSRF considerations.  
* Secure session management.  
* Input validation.  
* File upload validation.  
* API authorization.  
* Rate limiting strategy.  
* Sensitive data exposure.  
* Dependency vulnerabilities.  
* Error information leakage.  
* Audit logging.  
Jangan mengklaim aplikasi sudah enterprise-secure hanya karena Supabase Auth dan RLS sudah diaktifkan.  
Dokumentasikan risiko yang masih terbuka.  
  
**PART 8 — OFFLINE & API READINESS**  
Tahap 1 tidak perlu membangun seluruh fitur offline.  
Namun, arsitektur harus disiapkan untuk mendukung hybrid offline pada tahap berikutnya.  
**8.1 Offline Architecture Preparation**  
Rancang konsep:  
* Service Worker.  
* PWA manifest.  
* IndexedDB.  
* Local cache.  
* Outbox queue.  
* Sync worker.  
* Idempotency key.  
* Conflict detection.  
* Retry strategy.  
* Server acknowledgement.  
Tetapkan data yang kelak boleh diakses secara offline dan data yang harus tetap online.  
Jangan menyimpan seluruh data finansial secara lokal tanpa kebijakan keamanan.  
Jangan menganggap Last Write Wins aman untuk transaksi finansial.  
**8.2 API Integration Readiness**  
Siapkan pola integrasi API:  
* API client.  
* Request validation.  
* Response validation.  
* Authentication.  
* Authorization.  
* Rate limiting.  
* Retry.  
* Timeout.  
* Logging.  
* Error mapping.  
Untuk integrasi eksternal, gunakan adapter pattern.  
Jangan menanam API key ke frontend.  
Jangan mengimplementasikan API eksternal yang belum memiliki spesifikasi dan kredensial valid.  
  
**PART 9 — TESTING & QUALITY FOUNDATION**  
**9.1 Testing Strategy**  
Tentukan standar:  
**Unit Testing**  
* Utilities.  
* Validation.  
* Domain functions.  
* Formatting.  
* Business rules.  
**Integration Testing**  
* Supabase queries.  
* Authentication.  
* RLS.  
* API services.  
* Database interactions.  
**Component Testing**  
* Forms.  
* Tables.  
* Navigation.  
* Dialogs.  
* Error states.  
**End-to-End Testing**  
* Login.  
* Logout.  
* Protected routes.  
* Organization switching.  
* Permission checks.  
* Responsive navigation.  
Gunakan framework testing yang kompatibel dengan repository.  
Jangan menambahkan banyak testing tools yang memiliki fungsi tumpang tindih.  
**9.2 Quality Gates**  
Sebelum Tahap 1 dinyatakan selesai, minimal:  
* Project dependencies dapat diinstal.  
* Type checking berhasil.  
* Linting berhasil atau warning terdokumentasi.  
* Production build berhasil.  
* Tidak ada critical runtime error pada fitur yang diperiksa.  
* Authentication flow telah diuji jika tersedia.  
* Tenant isolation telah diuji pada scope yang diimplementasikan.  
* Database migration tervalidasi.  
* Tidak ada secret yang terekspos.  
* Dokumentasi teknis tersedia.  
Jika ada kegagalan, tampilkan secara eksplisit.  
Jangan memanipulasi hasil pengujian atau mengubah konfigurasi hanya agar pemeriksaan terlihat berhasil.  
  
**PART 10 — IMPLEMENTATION RULES**  
Setelah audit dan arsitektur selesai, lakukan implementasi fondasi yang diperlukan.  
**10.1 Safe Implementation**  
Prioritaskan:  
1. Memperbaiki error kritis yang menghalangi development.  
2. Memperbaiki struktur yang benar-benar bermasalah.  
3. Menstandarkan konfigurasi.  
4. Menyiapkan database foundation.  
5. Menyiapkan authentication foundation.  
6. Menyiapkan authorization foundation.  
7. Menyiapkan design system.  
8. Menyiapkan application shell.  
9. Menyiapkan testing foundation.  
10. Menyiapkan dokumentasi.  
Jangan mengembangkan seluruh fitur bisnis.  
**10.2 Non-Destructive Rules**  
WAJIB:  
* Jangan menghapus fitur yang masih berfungsi.  
* Jangan menghapus tabel existing tanpa justifikasi dan persetujuan.  
* Jangan melakukan reset database production.  
* Jangan menimpa environment variables.  
* Jangan mengganti framework tanpa analisis.  
* Jangan menghapus data existing.  
* Jangan melakukan destructive migration.  
* Jangan membuat dummy financial data yang terlihat seperti data produksi.  
* Jangan membuat fitur palsu.  
* Jangan menonaktifkan security checks untuk menghindari error.  
Jika menemukan perubahan yang berisiko tinggi, dokumentasikan dan minta persetujuan sebelum melakukannya.  
**10.3 File Modification Protocol**  
Sebelum mengubah file:  
1. Periksa isi file.  
2. Identifikasi dependency.  
3. Identifikasi file lain yang terpengaruh.  
4. Tentukan perubahan minimum.  
5. Lakukan perubahan.  
6. Jalankan pemeriksaan.  
7. Dokumentasikan hasil.  
Hindari rewrite seluruh file jika hanya beberapa bagian yang perlu diperbaiki.  
Gunakan patch yang terarah.  
**10.4 Progress Reporting**  
Setiap pekerjaan harus dilaporkan dengan:  
* Task ID.  
* Task description.  
* Files inspected.  
* Files modified.  
* Changes made.  
* Tests executed.  
* Test result.  
* Remaining issue.  
* Risk level.  
Jangan hanya memberikan laporan bahwa pekerjaan sudah selesai tanpa detail implementasi.  
  
**PART 11 — REQUIRED DELIVERABLES**  
Buat folder dokumentasi proyek jika belum tersedia.  
Gunakan folder seperti:  
```
docs/
└── phase-1/
    ├── 01-project-overview.md
    ├── 02-repository-audit.md
    ├── 03-technology-stack.md
    ├── 04-feature-inventory.md
    ├── 05-gap-analysis.md
    ├── 06-system-architecture.md
    ├── 07-architecture-decisions.md
    ├── 08-database-strategy.md
    ├── 09-security-baseline.md
    ├── 10-ui-ux-foundation.md
    ├── 11-api-offline-readiness.md
    ├── 12-testing-strategy.md
    ├── 13-implementation-log.md
    ├── 14-known-issues.md
    └── 15-phase-1-completion-report.md

```
Jika repository sudah mempunyai sistem dokumentasi yang lebih baik, pertahankan sistem tersebut.  
**Deliverable 1 — Repository Audit Report**  
Berisi:  
* Struktur repository.  
* Technology stack.  
* Dependency audit.  
* Existing feature inventory.  
* Code quality findings.  
* UI/UX findings.  
* Security findings.  
* Build and test results.  
**Deliverable 2 — Gap Analysis**  
Berisi:  
* Product capability mapping.  
* Technical gap.  
* Missing features.  
* Duplicate features.  
* Critical risks.  
* Priority matrix.  
* Recommended actions.  
**Deliverable 3 — Final Architecture**  
Berisi:  
* Logical architecture.  
* Component architecture.  
* Module boundaries.  
* Data flow.  
* Authentication flow.  
* Authorization flow.  
* Integration strategy.  
* Offline architecture strategy.  
* Mermaid diagrams.  
**Deliverable 4 — Database Foundation**  
Berisi:  
* Database naming convention.  
* Tenant strategy.  
* Entity relationship concept.  
* Migration strategy.  
* RLS strategy.  
* Financial data integrity policy.  
* Supabase configuration findings.  
**Deliverable 5 — Application Foundation**  
Berisi:  
* Folder structure.  
* Type system.  
* Configuration strategy.  
* Service architecture.  
* Error handling.  
* Logging.  
* UI design system.  
* Navigation architecture.  
**Deliverable 6 — Security & Testing Foundation**  
Berisi:  
* Security baseline.  
* RBAC design.  
* RLS strategy.  
* Testing framework.  
* Quality gates.  
* Known security risks.  
**Deliverable 7 — Phase 2 Development Backlog**  
Buat backlog yang siap digunakan pada Tahap 2.  
Kelompokkan menjadi:  
* Epic.  
* Feature.  
* User story.  
* Technical task.  
* Dependencies.  
* Acceptance criteria.  
* Priority.  
* Estimated complexity.  
Tahap 2 harus berfokus pada Core Financial & Cost Intelligence Engine.  
  
**PART 12 — PHASE 1 ACCEPTANCE CRITERIA**  
Tahap 1 dinyatakan selesai apabila seluruh kriteria berikut sudah diperiksa.  
**Repository**  
* Repository telah diaudit.   
* Struktur aplikasi telah dipahami.   
* Technology stack telah dipetakan.   
* Dependency telah diperiksa.   
* Fitur existing telah diinventarisasi.   
* Duplicate implementation telah diidentifikasi.   
* Critical errors telah diperiksa.   
**Architecture**  
* Arsitektur final terdokumentasi.   
* Module boundaries ditetapkan.   
* Architecture decisions terdokumentasi.   
* Data flow terdokumentasi.   
* Integrasi eksternal telah direncanakan.   
* Offline architecture telah direncanakan.   
**Database & Security**  
* Supabase configuration telah diperiksa.   
* Multi-tenant strategy telah ditetapkan.   
* Database migration strategy tersedia.   
* RLS strategy terdokumentasi.   
* Authentication dan RBAC foundation telah diperiksa.   
* Monetary precision strategy ditetapkan.   
* Secret management telah diperiksa.   
**Application Foundation**  
* Struktur aplikasi konsisten.   
* Konfigurasi environment tersedia.   
* Type system terdokumentasi.   
* Error handling tersedia atau rencananya jelas.   
* Design system tersedia atau distandarkan.   
* Navigation foundation siap dikembangkan.   
**Quality**  
* Type check diperiksa.   
* Lint diperiksa.   
* Build diperiksa.   
* Testing strategy tersedia.   
* Critical issue terdokumentasi.   
* Tidak ada destructive change tanpa persetujuan.   
**Documentation**  
* Repository audit report tersedia.   
* Gap analysis tersedia.   
* System architecture tersedia.   
* Database strategy tersedia.   
* Security baseline tersedia.   
* Testing strategy tersedia.   
* Phase 2 backlog tersedia.   
* Completion report tersedia.   
Jika ada kriteria yang belum terpenuhi, status Tahap 1 harus dinyatakan **PARTIALLY COMPLETED**, bukan COMPLETED.  
  
**PART 13 — FINAL EXECUTION INSTRUCTION**  
Mulai pekerjaan dengan urutan berikut:  
**STEP 1 — DISCOVERY**  
Audit repository secara menyeluruh tanpa mengubah kode.  
**STEP 2 — ASSESSMENT**  
Analisis kondisi aktual dan identifikasi gap.  
**STEP 3 — ARCHITECTURE**  
Tentukan arsitektur final berdasarkan hasil audit.  
**STEP 4 — FOUNDATION IMPLEMENTATION**  
Implementasikan perubahan fondasi yang diperlukan dengan pendekatan minimum dan aman.  
**STEP 5 — VALIDATION**  
Jalankan build, type checking, linting, dan testing yang tersedia.  
**STEP 6 — DOCUMENTATION**  
Simpan seluruh dokumentasi hasil pekerjaan ke repository.  
**STEP 7 — COMPLETION REPORT**  
Berikan laporan lengkap dan backlog Tahap 2.  
**ATURAN AKHIR**  
1. Jangan melewati tahap audit.  
2. Jangan langsung melakukan rebuild.  
3. Jangan mengembangkan seluruh fitur Cost Intelligence OS pada tahap ini.  
4. Jangan membuat database schema lengkap untuk semua modul sebelum desainnya diperlukan dan tervalidasi.  
5. Jangan mengarang hasil pemeriksaan.  
6. Jangan menyatakan fitur berfungsi jika belum diuji.  
7. Jangan menghapus implementasi existing yang masih valid.  
8. Jangan mengubah production data.  
9. Jangan mengorbankan keamanan demi kecepatan.  
10. Semua perubahan harus terdokumentasi.  
**Prioritas utama adalah menghasilkan repository yang stabil, arsitektur yang jelas, database foundation yang aman, design system yang konsisten, serta dokumentasi yang cukup untuk melanjutkan ke Tahap 2.**  
Mulailah dengan membaca repository yang tersedia. Berikan ringkasan hasil discovery dan daftar risiko kritis sebelum melakukan perubahan yang berdampak besar.  
Setelah itu, lanjutkan implementasi fondasi yang aman dan dapat diverifikasi.  
Jangan berhenti hanya pada rekomendasi apabila akses repository dan lingkungan memungkinkan implementasi. Namun, jangan mengambil tindakan destruktif atau berisiko tinggi tanpa persetujuan.  
**END OF MASTER PROMPT 1 — PHASE 1**  
