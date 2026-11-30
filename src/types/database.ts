export interface TableDefinition<Row, Insert = Partial<Row>, Update = Partial<Insert>> {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
}

export interface Database {
  public: {
    Tables: {
      organizations: TableDefinition<
        {
          id: string;
          name: string;
          slug: string;
          base_currency: string;
          industry: string;
          scale_tier: 'SME' | 'ENTERPRISE';
          is_active: boolean;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        },
        {
          id?: string;
          name: string;
          slug: string;
          base_currency?: string;
          industry?: string;
          scale_tier?: 'SME' | 'ENTERPRISE';
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        }
      >;
      organization_settings: TableDefinition<{
        id: string;
        organization_id: string;
        fiscal_year_start_month: number;
        default_costing_method: 'ACTUAL' | 'STANDARD' | 'ABC' | 'JOB' | 'PROCESS';
        default_fx_rate_type: 'SPOT' | 'AVERAGE' | 'CLOSING' | 'BUDGET';
        allow_offline_draft_entry: boolean;
        require_approval_before_post: boolean;
        enforce_segregation_of_duties: boolean;
        decimal_display_precision: number;
        industry_template_config: Record<string, unknown>;
        created_at: string;
        updated_at: string;
      }>;
      user_profiles: TableDefinition<
        {
          id: string;
          full_name: string;
          email: string;
          default_organization_id: string | null;
          locale: string;
          theme_preference: 'dark' | 'light';
          is_active: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id: string;
          full_name: string;
          email: string;
          default_organization_id?: string | null;
          locale?: string;
          theme_preference?: 'dark' | 'light';
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        }
      >;
      roles: TableDefinition<{
        id: string;
        code: string;
        name: string;
        description: string;
        is_system_role: boolean;
        created_at: string;
      }>;
      permissions: TableDefinition<{
        id: string;
        code: string;
        module: string;
        action: string;
        description: string;
        created_at: string;
      }>;
      organization_members: TableDefinition<
        {
          id: string;
          organization_id: string;
          user_id: string;
          role_id: string;
          status: 'ACTIVE' | 'INVITED' | 'SUSPENDED';
          invited_by: string | null;
          joined_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          organization_id: string;
          user_id: string;
          role_id: string;
          status?: 'ACTIVE' | 'INVITED' | 'SUSPENDED';
          invited_by?: string | null;
          joined_at?: string | null;
        }
      >;
      branches: TableDefinition<
        {
          id: string;
          organization_id: string;
          code: string;
          name: string;
          currency_code: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        },
        {
          id?: string;
          organization_id: string;
          code: string;
          name: string;
          currency_code?: string;
          is_active?: boolean;
        }
      >;
      departments: TableDefinition<
        {
          id: string;
          organization_id: string;
          branch_id: string | null;
          code: string;
          name: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        },
        {
          id?: string;
          organization_id: string;
          branch_id?: string | null;
          code: string;
          name: string;
          is_active?: boolean;
        }
      >;
      cost_centers: TableDefinition<
        {
          id: string;
          organization_id: string;
          department_id: string | null;
          parent_cost_center_id: string | null;
          code: string;
          name: string;
          cost_center_type: 'PRODUCTION' | 'SERVICE' | 'ADMINISTRATIVE' | 'COMMERCIAL' | 'SHARED';
          is_active: boolean;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        },
        {
          id?: string;
          organization_id: string;
          department_id?: string | null;
          parent_cost_center_id?: string | null;
          code: string;
          name: string;
          cost_center_type?: 'PRODUCTION' | 'SERVICE' | 'ADMINISTRATIVE' | 'COMMERCIAL' | 'SHARED';
          is_active?: boolean;
        }
      >;
      projects: TableDefinition<{
        id: string;
        organization_id: string;
        branch_id: string | null;
        department_id: string | null;
        cost_center_id: string | null;
        code: string;
        name: string;
        project_type: 'INTERNAL' | 'CLIENT' | 'CAPEX' | 'R_AND_D';
        status: 'PLANNED' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';
        is_active: boolean;
        created_at: string;
        updated_at: string;
        deleted_at: string | null;
      }>;
      customers: TableDefinition<{
        id: string;
        organization_id: string;
        code: string;
        name: string;
        is_active: boolean;
      }>;
      vendors: TableDefinition<{
        id: string;
        organization_id: string;
        code: string;
        name: string;
        is_active: boolean;
      }>;
      accounting_periods: TableDefinition<{
        id: string;
        organization_id: string;
        fiscal_year_id: string;
        period_number: number;
        name: string;
        start_date: string;
        end_date: string;
        status: 'OPEN' | 'SOFT_CLOSED' | 'CLOSED';
        closed_at: string | null;
        closed_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      chart_of_accounts: TableDefinition<{
        id: string;
        organization_id: string;
        category_id: string;
        parent_account_id: string | null;
        code: string;
        name: string;
        account_class: string;
        currency_code: string | null;
        is_postable: boolean;
        is_active: boolean;
        created_at: string;
        updated_at: string;
        deleted_at: string | null;
      }>;
      fx_rates: TableDefinition<
        {
          id: string;
          organization_id: string | null;
          source_currency: string;
          target_currency: string;
          fx_rate: string;
          rate_date: string;
          rate_source: string;
          rate_type: 'SPOT' | 'AVERAGE' | 'CLOSING' | 'BUDGET';
          effective_from: string;
          effective_to: string | null;
          created_by: string | null;
          created_at: string;
        },
        {
          id?: string;
          organization_id: string;
          source_currency: string;
          target_currency: string;
          fx_rate: string | number;
          rate_date: string;
          rate_source: string;
          rate_type?: 'SPOT' | 'AVERAGE' | 'CLOSING' | 'BUDGET';
          effective_from: string;
          effective_to?: string | null;
          created_by?: string | null;
        }
      >;
      transaction_classifications: TableDefinition<{
        id: string;
        organization_id: string | null;
        code: string;
        name: string;
        base_transaction_type: string;
        impact_direction: 'INFLOW' | 'OUTFLOW' | 'ADJUSTMENT';
        default_cost_behavior: 'FIXED' | 'VARIABLE' | 'SEMI_VARIABLE' | 'STEP' | null;
        default_directness: 'DIRECT' | 'INDIRECT' | null;
        required_dimensions: string[];
        description: string | null;
        is_system: boolean;
        is_active: boolean;
      }>;
      transaction_import_batches: TableDefinition<
        {
          id: string;
          organization_id: string;
          source_type: 'CSV' | 'EXCEL' | 'EXTERNAL_API' | 'INTERNAL_API';
          file_name: string | null;
          idempotency_key: string;
          total_rows: number;
          valid_rows: number;
          error_rows: number;
          status: 'STAGED' | 'VALIDATED' | 'COMMITTED' | 'FAILED' | 'ROLLED_BACK';
          uploaded_by: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          organization_id: string;
          source_type: 'CSV' | 'EXCEL' | 'EXTERNAL_API' | 'INTERNAL_API';
          file_name?: string | null;
          idempotency_key: string;
          total_rows: number;
          valid_rows: number;
          error_rows: number;
          status: 'STAGED' | 'VALIDATED' | 'COMMITTED' | 'FAILED' | 'ROLLED_BACK';
          uploaded_by?: string | null;
        }
      >;
      transactions: TableDefinition<
        {
          id: string;
          organization_id: string;
          branch_id: string | null;
          department_id: string | null;
          cost_center_id: string | null;
          project_id: string | null;
          accounting_period_id: string;
          customer_id: string | null;
          vendor_id: string | null;
          import_batch_id: string | null;
          reversed_transaction_id: string | null;
          reversal_reason: string | null;
          transaction_number: string;
          transaction_type: string;
          classification_code: string;
          transaction_date: string;
          posting_date: string | null;
          currency_code: string;
          functional_currency_code: string;
          gross_amount: string;
          discount_amount: string;
          tax_amount: string;
          net_amount: string;
          original_amount: string;
          exchange_rate: string;
          functional_amount: string;
          payment_status: string;
          approval_status: string;
          description: string;
          source_channel: string;
          idempotency_key: string | null;
          version: number;
          status: string;
          created_by: string;
          approved_by: string | null;
          posted_by: string | null;
          posted_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          organization_id: string;
          branch_id?: string | null;
          department_id?: string | null;
          cost_center_id?: string | null;
          project_id?: string | null;
          accounting_period_id: string;
          customer_id?: string | null;
          vendor_id?: string | null;
          import_batch_id?: string | null;
          reversed_transaction_id?: string | null;
          reversal_reason?: string | null;
          transaction_number: string;
          transaction_type: string;
          classification_code: string;
          transaction_date: string;
          posting_date?: string | null;
          currency_code: string;
          functional_currency_code: string;
          gross_amount: string;
          discount_amount: string;
          tax_amount: string;
          net_amount: string;
          original_amount: string;
          exchange_rate: string;
          functional_amount: string;
          payment_status?: string;
          approval_status?: string;
          description: string;
          source_channel?: string;
          idempotency_key?: string | null;
          version?: number;
          status?: string;
          created_by: string;
          approved_by?: string | null;
          posted_by?: string | null;
          posted_at?: string | null;
        }
      >;
      transaction_lines: TableDefinition<
        {
          id: string;
          organization_id: string;
          transaction_id: string;
          line_number: number;
          account_id: string;
          cost_center_id: string | null;
          project_id: string | null;
          unit_of_measure: string | null;
          quantity: string;
          unit_price: string;
          discount_amount: string;
          tax_amount: string;
          original_line_amount: string;
          functional_line_amount: string;
          cost_behavior_override: string | null;
          directness_override: string | null;
          description: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          organization_id: string;
          transaction_id: string;
          line_number: number;
          account_id: string;
          cost_center_id?: string | null;
          project_id?: string | null;
          unit_of_measure?: string | null;
          quantity: string;
          unit_price: string;
          discount_amount?: string;
          tax_amount?: string;
          original_line_amount: string;
          functional_line_amount: string;
          cost_behavior_override?: string | null;
          directness_override?: string | null;
          description?: string | null;
        }
      >;
      transaction_attachments: TableDefinition<
        {
          id: string;
          organization_id: string;
          transaction_id: string;
          bucket_id: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          size_bytes: number;
          checksum_sha256: string | null;
          uploaded_by: string | null;
          created_at: string;
        },
        {
          id?: string;
          organization_id: string;
          transaction_id: string;
          bucket_id?: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          size_bytes: number;
          checksum_sha256?: string | null;
          uploaded_by?: string | null;
        }
      >;
      transaction_status_history: TableDefinition<
        {
          id: string;
          organization_id: string;
          transaction_id: string;
          from_status: string | null;
          to_status: string;
          changed_by: string;
          reason: string | null;
          changed_at: string;
        },
        {
          organization_id: string;
          transaction_id: string;
          from_status: string | null;
          to_status: string;
          changed_by: string;
          reason?: string | null;
        }
      >;
      cost_classifications: TableDefinition<
        {
          id: string;
          organization_id: string;
          account_id: string | null;
          cost_center_id: string | null;
          rule_name: string;
          cost_category: string;
          directness: 'DIRECT' | 'INDIRECT';
          cost_behavior: 'FIXED' | 'VARIABLE' | 'SEMI_VARIABLE' | 'STEP';
          controllability: 'CONTROLLABLE' | 'UNCONTROLLABLE';
          product_period_type: 'PRODUCT' | 'PERIOD';
          operating_scope: 'OPERATING' | 'NON_OPERATING';
          recurrence: 'RECURRING' | 'NON_RECURRING';
          cash_nature: 'CASH' | 'NON_CASH';
          expenditure_nature: 'CAPITAL' | 'REVENUE';
          functional_scope: 'MANUFACTURING' | 'NON_MANUFACTURING';
          measurement_basis: 'STANDARD' | 'ACTUAL';
          traceability_type: 'TRACEABLE' | 'ALLOCATED';
          decision_relevance: 'RELEVANT' | 'IRRELEVANT';
          industry_classification: string;
          fixed_component_ratio: string | null;
          priority_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          organization_id: string;
          account_id?: string | null;
          cost_center_id?: string | null;
          rule_name: string;
          cost_category: string;
          directness: 'DIRECT' | 'INDIRECT';
          cost_behavior: 'FIXED' | 'VARIABLE' | 'SEMI_VARIABLE' | 'STEP';
          controllability: 'CONTROLLABLE' | 'UNCONTROLLABLE';
          product_period_type: 'PRODUCT' | 'PERIOD';
          operating_scope?: 'OPERATING' | 'NON_OPERATING';
          recurrence: 'RECURRING' | 'NON_RECURRING';
          cash_nature: 'CASH' | 'NON_CASH';
          expenditure_nature: 'CAPITAL' | 'REVENUE';
          functional_scope?: 'MANUFACTURING' | 'NON_MANUFACTURING';
          measurement_basis?: 'STANDARD' | 'ACTUAL';
          traceability_type?: 'TRACEABLE' | 'ALLOCATED';
          decision_relevance?: 'RELEVANT' | 'IRRELEVANT';
          industry_classification?: string;
          fixed_component_ratio?: string | null;
          priority_order?: number;
          is_active?: boolean;
        }
      >;
      cost_pools: TableDefinition<
        {
          id: string;
          organization_id: string;
          cost_center_id: string | null;
          code: string;
          name: string;
          pool_type: 'SERVICE' | 'PRODUCTION' | 'ACTIVITY' | 'OVERHEAD' | 'SHARED';
          is_active: boolean;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          organization_id: string;
          cost_center_id?: string | null;
          code: string;
          name: string;
          pool_type: 'SERVICE' | 'PRODUCTION' | 'ACTIVITY' | 'OVERHEAD' | 'SHARED';
        }
      >;
      cost_allocation_runs: TableDefinition<
        {
          id: string;
          organization_id: string;
          accounting_period_id: string;
          allocation_method: 'DIRECT' | 'STEP_DOWN' | 'RECIPROCAL' | 'ABC';
          currency_code: string;
          total_pool_amount: string;
          total_allocated_amount: string;
          reconciliation_variance: string;
          status: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
          executed_by: string | null;
          executed_at: string;
        },
        {
          id?: string;
          organization_id: string;
          accounting_period_id: string;
          allocation_method: 'DIRECT' | 'STEP_DOWN' | 'RECIPROCAL' | 'ABC';
          currency_code: string;
          total_pool_amount: string;
          total_allocated_amount: string;
          reconciliation_variance: string;
          status?: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
          executed_by?: string | null;
        }
      >;
      cost_allocation_details: TableDefinition<
        {
          id: string;
          organization_id: string;
          allocation_run_id: string;
          source_cost_pool_id: string;
          target_cost_center_id: string | null;
          target_cost_object_id: string | null;
          driver_quantity: string;
          allocation_rate: string;
          allocated_amount: string;
          step_order: number;
          created_at: string;
        },
        {
          organization_id: string;
          allocation_run_id: string;
          source_cost_pool_id: string;
          target_cost_center_id?: string | null;
          target_cost_object_id?: string | null;
          driver_quantity: string;
          allocation_rate: string;
          allocated_amount: string;
          step_order: number;
        }
      >;
      sync_operations: TableDefinition<
        {
          id: string;
          organization_id: string;
          user_id: string;
          entity_type: string;
          entity_id: string | null;
          operation_type: 'CREATE' | 'UPDATE' | 'DELETE';
          base_version: number;
          payload: Record<string, unknown>;
          client_timestamp: string;
          server_timestamp: string;
          idempotency_key: string;
          sync_status: 'PENDING' | 'ACKED' | 'CONFLICT' | 'REJECTED' | 'FAILED';
          conflict_status: string;
          error_message: string | null;
        },
        {
          id?: string;
          organization_id: string;
          user_id: string;
          entity_type: string;
          entity_id?: string | null;
          operation_type: 'CREATE' | 'UPDATE' | 'DELETE';
          base_version: number;
          payload: Record<string, unknown>;
          client_timestamp: string;
          idempotency_key: string;
          sync_status?: 'PENDING' | 'ACKED' | 'CONFLICT' | 'REJECTED' | 'FAILED';
          conflict_status?: string;
          error_message?: string | null;
        }
      >;
      audit_logs: TableDefinition<
        {
          id: string;
          organization_id: string | null;
          actor_user_id: string | null;
          module: string;
          action: string;
          entity_type: string;
          entity_id: string | null;
          request_id: string;
          result_status: 'SUCCESS' | 'DENIED' | 'FAILED';
          error_code: string | null;
          metadata: Record<string, unknown>;
          created_at: string;
        },
        {
          organization_id?: string | null;
          actor_user_id?: string | null;
          module: string;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          request_id: string;
          result_status: 'SUCCESS' | 'DENIED' | 'FAILED';
          error_code?: string | null;
          metadata?: Record<string, unknown>;
        }
      >;
      budgets: TableDefinition<{
        id: string;
        organization_id: string;
        fiscal_year_id: string;
        code: string;
        name: string;
        currency_code: string;
        status: string;
        budget_type: string;
        branch_id: string | null;
        department_id: string | null;
        cost_center_id: string | null;
        owner_user_id: string | null;
        approved_by: string | null;
        locked_at: string | null;
        assumption_summary: string | null;
        created_by: string;
        created_at: string;
        updated_at: string;
      }>;
      budget_versions: TableDefinition<{
        id: string;
        organization_id: string;
        budget_id: string;
        version_number: number;
        version_label: string;
        version_category: string;
        planning_method: string;
        is_baseline: boolean;
        status: string;
        created_by: string;
        created_at: string;
      }>;
      budget_lines: TableDefinition<{
        id: string;
        organization_id: string;
        budget_version_id: string;
        accounting_period_id: string;
        account_id: string;
        cost_center_id: string | null;
        department_id: string | null;
        budget_amount: string;
        currency_code: string;
        notes: string | null;
        created_at: string;
        updated_at: string;
      }>;
      budget_allocations: TableDefinition<{
        id: string;
        organization_id: string;
        budget_version_id: string;
        source_pool_name: string;
        allocation_basis: string;
        department_id: string | null;
        cost_center_id: string | null;
        driver_quantity: string;
        allocation_rate: string;
        allocated_amount: string;
        pool_total_amount: string;
        reconciliation_passed: boolean;
        currency_code: string;
        created_at: string;
      }>;
      budget_approvals: TableDefinition<{
        id: string;
        organization_id: string;
        budget_id: string;
        budget_version_id: string | null;
        actor_user_id: string;
        from_status: string;
        to_status: string;
        comments: string | null;
        delegated_from_user_id: string | null;
        created_at: string;
      }>;
      forecast_versions: TableDefinition<{
        id: string;
        organization_id: string;
        fiscal_year_id: string;
        name: string;
        version_number: number;
        forecast_method: string;
        horizon_months: number;
        rolling_window_months: number;
        status: string;
        created_by: string;
        created_at: string;
        updated_at: string;
      }>;
      forecast_lines: TableDefinition<{
        id: string;
        organization_id: string;
        forecast_version_id: string;
        accounting_period_id: string;
        account_id: string;
        cost_center_id: string | null;
        forecast_amount: string;
        currency_code: string;
        created_at: string;
      }>;
      forecast_runs: TableDefinition<{
        id: string;
        organization_id: string;
        forecast_version_id: string;
        forecast_method: string;
        parameters_json: Record<string, unknown>;
        executed_by: string | null;
        status: string;
        created_at: string;
      }>;
      forecast_accuracy_results: TableDefinition<{
        id: string;
        organization_id: string;
        forecast_version_id: string;
        scope_type: string;
        scope_ref: string;
        mae: string;
        mape: string | null;
        wape: string | null;
        bias: string;
        sample_count: number;
        created_at: string;
      }>;
      scenarios: TableDefinition<{
        id: string;
        organization_id: string;
        code: string;
        name: string;
        scenario_type: string;
        base_forecast_version_id: string | null;
        status: string;
        description: string | null;
        created_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      scenario_runs: TableDefinition<{
        id: string;
        organization_id: string;
        scenario_id: string;
        run_mode: string;
        simulation_seed: number | null;
        iterations: number | null;
        model_version: string;
        executed_by: string | null;
        created_at: string;
      }>;
      scenario_results: TableDefinition<{
        id: string;
        organization_id: string;
        scenario_run_id: string;
        metric_code: string;
        baseline_value: string;
        scenario_value: string;
        impact_delta: string;
        p10_value: string | null;
        p50_value: string | null;
        p90_value: string | null;
        currency_code: string | null;
        created_at: string;
      }>;
      kpi_definitions: TableDefinition<{
        id: string;
        organization_id: string | null;
        kpi_code: string;
        kpi_name: string;
        domain_group: string;
        business_definition: string;
        formula_expression: string;
        data_source: string;
        calculation_frequency: string;
        unit: string;
        directionality: string;
        threshold_warning: string | null;
        threshold_critical: string | null;
        owner_role: string;
        drilldown_route: string;
        created_at: string;
        updated_at: string;
      }>;
      kpi_results: TableDefinition<{
        id: string;
        organization_id: string;
        kpi_code: string;
        period_label: string;
        numeric_value: string | null;
        unit: string;
        status_flag: string;
        calculated_at: string;
      }>;
      industry_benchmarks: TableDefinition<{
        id: string;
        organization_id: string | null;
        industry: string;
        sub_industry: string | null;
        geography: string;
        company_size: string;
        reporting_period: string;
        currency_code: string | null;
        metric_code: string;
        metric_name: string;
        benchmark_value: string;
        unit: string;
        directionality: string;
        source_name: string;
        source_url: string | null;
        publication_date: string;
        data_quality: string;
        methodology: string;
        sample_size: number | null;
        limitations: string | null;
        is_internal: boolean;
        created_at: string;
        updated_at: string;
      }>;
      economic_indicators: TableDefinition<{
        id: string;
        organization_id: string | null;
        category: string;
        indicator_code: string;
        indicator_name: string;
        region: string;
        period_label: string;
        current_value: string;
        previous_value: string;
        change_rate_pct: string;
        unit: string;
        source_name: string;
        source_url: string | null;
        published_at: string;
        limitations: string | null;
        ingestion_mode: string;
        created_at: string;
        updated_at: string;
      }>;
      company_exposures: TableDefinition<{
        id: string;
        organization_id: string;
        indicator_category: string;
        business_exposure: string;
        impact_target: string;
        exposure_amount: string;
        currency_code: string;
        sensitivity_factor: string;
        financial_exposure_score: number;
        operational_dependency_score: number;
        business_sensitivity_score: number;
        probability_score: number;
        duration_score: number;
        uncontrollability_score: number;
        created_at: string;
        updated_at: string;
      }>;
      economic_impact_assessments: TableDefinition<{
        id: string;
        organization_id: string;
        indicator_id: string;
        exposure_id: string;
        estimated_cost_impact: string;
        estimated_revenue_impact: string;
        net_financial_impact: string;
        risk_priority_score: string;
        impact_horizon: string;
        created_at: string;
      }>;
      economic_alerts: TableDefinition<{
        id: string;
        organization_id: string;
        severity: string;
        title: string;
        summary: string;
        source_attribution: string;
        is_acknowledged: boolean;
        created_at: string;
      }>;
      cost_detections: TableDefinition<{
        id: string;
        organization_id: string;
        detection_category: string;
        detection_type: string;
        affected_account_code: string | null;
        cost_center_code: string | null;
        department_name: string | null;
        vendor_or_product: string | null;
        period_label: string;
        actual_value: string;
        reference_value: string;
        variance_value: string;
        estimated_financial_impact: string;
        severity: string;
        detection_method: string;
        evidence_summary: string;
        possible_root_cause: string;
        recommendation: string;
        status: string;
        assigned_owner: string | null;
        resolution_notes: string | null;
        created_at: string;
        updated_at: string;
      }>;
      cost_savings_tracking: TableDefinition<{
        id: string;
        organization_id: string;
        detection_id: string;
        savings_stage: string;
        amount: string;
        currency_code: string;
        baseline_reference: string;
        comparison_period: string;
        measurement_methodology: string;
        verification_evidence: string | null;
        verified_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      strategic_insights: TableDefinition<{
        id: string;
        organization_id: string;
        title: string;
        category: string;
        framework: string;
        business_context: string;
        observed_issue: string;
        supporting_evidence: string;
        root_cause: string;
        financial_impact: string;
        strategic_implication: string;
        recommended_strategy: string;
        priority_score: string;
        horizon: string;
        complexity: string;
        expected_benefit: string;
        risk_summary: string;
        kpi_target: string;
        responsible_owner: string;
        review_date: string;
        created_at: string;
        updated_at: string;
      }>;
      strategic_actions: TableDefinition<{
        id: string;
        organization_id: string;
        insight_id: string;
        action_title: string;
        owner_name: string;
        due_date: string;
        status: string;
        progress_pct: number;
        approved_by: string | null;
        created_at: string;
        updated_at: string;
      }>;
      ai_analysis_runs: TableDefinition<{
        id: string;
        organization_id: string;
        actor_user_id: string | null;
        analysis_module: string;
        user_question: string;
        model_name: string;
        response_json: Record<string, unknown>;
        data_period: string;
        created_at: string;
      }>;
    };
    Views: Record<string, never>;
    Functions: {
      bootstrap_tenant_organization: {
        Args: {
          p_org_name: string;
          p_slug?: string | null;
          p_base_currency?: string;
          p_industry?: string;
        };
        Returns: Record<string, unknown>;
      };
    };
    Enums: Record<string, never>;
  };
}
