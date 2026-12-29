/**
 * Operation registry entrypoint.
 */
import { ExtractAtScaleModelOperation } from "./extract-model-from-atscale/ExtractAtScaleModelOperation.js";
import { GeneratePowerBIFromNamespaceOperation } from "./generate-powerbi-from-namespace/GeneratePowerBIFromNamespaceOperation.js";
import { GenerateNotebookFromConnectionOperation } from "./generate-notebook-from-connection/GenerateNotebookFromConnectionOperation.js";
import { GenerateTableauFromNamespaceOperation } from "./generate-tableau-from-namespace/GenerateTableauFromNamespaceOperation.js";
import { EchoConnectionMetaDataOperation } from "./sql/EchoConnectionMetaDataOperation.js";
import { GenerateSMLFromConnectionOperation } from "./generate-sml-from-connection/GenerateSMLFromConnectionOperation.js";
import { GenerateSMLFromDDLOperation } from "./generate-sml-from-ddl/GenerateSMLFromDDLOperation.js";
import { GenerateSMLFromXMLOperation } from "./generate-sml-from-xml/GenerateSMLFromXMLOperation.js";
import { GenerateSMLFromBundleOperation } from "./generate-sml-from-bundle/GenerateSMLFromBundleOperation.js";
import { GenerateSMLFromTabularOperation } from "./generate-sml-from-tabular/GenerateSMLFromTabularOperation.js";
import { AnalyzePowerBIDaxGapsOperation } from "./analyze-powerbi-dax-gaps/AnalyzePowerBIDaxGapsOperation.js";
import { RebindPowerBIToAtScaleOperation } from "./rebind-powerbi-to-atscale/RebindPowerBIToAtScaleOperation.js";
import { RebindExcelToAtScaleOperation } from "./rebind-excel-to-atscale/RebindExcelToAtScaleOperation.js";
import { RebindTableauToAtScaleOperation } from "./rebind-tableau-to-atscale/RebindTableauToAtScaleOperation.js";
import { GenerateReportsFromSMLOperation } from "./generate-reports-from-sml/GenerateReportsFromSMLOperation.js";
import { RebindReportsToAtScaleOperation } from "./rebind-reports-to-atscale/RebindReportsToAtScaleOperation.js";
import { AnalyzeTableauHiveGapsOperation } from "./analyze-tableau-hive-gaps/AnalyzeTableauHiveGapsOperation.js";
import { GenerateSMLFromSsasMultidimensionalOperation } from "./generate-sml-from-ssas-multidimensional/GenerateSMLFromSsasMultidimensionalOperation.js";
import { GenerateReportFromXMLOperation } from "./generate-report-from-xml/GenerateReportFromXMLOperation.js";
import { GenerateReportFromSMLOperation } from "./generate-report-from-sml/GenerateReportFromSMLOperation.js";
import { ApplyStyleToSMLOperation } from "./apply-style-to-sml/ApplyStyleToSMLOperation.js";
import { GenerateSMLDocsOperation } from "./generate-sml-docs/GenerateSMLDocsOperation.js";
import { CleanUnusedSMLObjectsOperation } from "./clean-unused-sml-objects/CleanUnusedSMLObjectsOperation.js";
import { GenerateDCCubeFromSMLOperation } from "./generate-dc-cube-from-sml/GenerateDCCubeFromSMLOperation.js";
import { ExtractModelFromSMLOperation } from "./extract-model-from-sml/ExtractModelFromSMLOperation.js";
import { GenerateNamespaceFromModelOperation } from "./generate-namespace-from-model/GenerateNamespaceFromModelOperation.js";
import { GenerateMetricsFromModelOperation } from "./generate-metrics-from-model/GenerateMetricsFromModelOperation.js";
import { ExecuteSQLOnConnectionOperation } from "./execute-sql-on-connection/ExecuteSQLOnConnectionOperation.js";
import { ExtractDDLFromConnectionOperation } from "./extract-ddl-from-connection/ExtractDDLFromConnectionOperation.js";
import { GenerateExcelFromNamespaceOperation } from "./generate-excel-from-namespace/GenerateExcelFromNamespaceOperation.js";
import { ExtractQueryStatsFromAtScaleOperation } from "./extract-query-stats-from-atscale/ExtractQueryStatsFromAtScaleOperation.js";
import { ExtractQueriesFromAtScaleOperation } from "./extract-queries-from-atscale/ExtractQueriesFromAtScaleOperation.js";
import { ExecuteAtScaleQueryHarnessOperation } from "./execute-atscale-query-harness/ExecuteAtScaleQueryHarnessOperation.js";
import { ExecuteQueryOnConnectionOperation } from "./execute-query-on-connection/ExecuteQueryOnConnectionOperation.js";
import { GenerateAtScaleInstallYamlOperation } from "./generate-atscale-install-yaml/GenerateAtScaleInstallYamlOperation.js";
import { AtScaleListDataSourcesOperation } from "./atscale-list-data-sources/AtScaleListDataSourcesOperation.js";
import { AtScaleCreateDataSourceOperation } from "./atscale-create-data-source/AtScaleCreateDataSourceOperation.js";
import { AtScaleListReposOperation } from "./atscale-list-repos/AtScaleListReposOperation.js";
import { AtScaleCreateRepoOperation } from "./atscale-create-repo/AtScaleCreateRepoOperation.js";
import { AtScaleListDeploymentsOperation } from "./atscale-list-deployments/AtScaleListDeploymentsOperation.js";
import { AtScaleDeployCatalogOperation } from "./atscale-deploy-catalog/AtScaleDeployCatalogOperation.js";
import { AtScaleListModelErrorsOperation } from "./atscale-list-model-errors/AtScaleListModelErrorsOperation.js";
import { AtScaleListAggregatesOperation } from "./atscale-list-aggregates/AtScaleListAggregatesOperation.js";
import { AtScaleRebuildAggregatesOperation } from "./atscale-rebuild-aggregates/AtScaleRebuildAggregatesOperation.js";
import { AtScaleListAggregateBuildHistoryOperation } from "./atscale-list-aggregate-build-history/AtScaleListAggregateBuildHistoryOperation.js";
import { AtScaleExportAggregatesOperation } from "./atscale-export-aggregates/AtScaleExportAggregatesOperation.js";
import { AtScaleImportAggregatesOperation } from "./atscale-import-aggregates/AtScaleImportAggregatesOperation.js";
import { GenerateDDLFromAtScaleOperation } from "./generate-ddl-from-atscale/GenerateDDLFromAtScaleOperation.js";
import { ExtractDataShapeFromConnectionOperation } from "./extract-data-shape-from-connection/ExtractDataShapeFromConnectionOperation.js";
import { GenerateDDLFromDataShapeOperation } from "./generate-ddl-from-data-shape/GenerateDDLFromDataShapeOperation.js";
import { GenerateDataFromDataShapeOperation } from "./generate-data-from-data-shape/GenerateDataFromDataShapeOperation.js";
import { GenerateDataFromDataShapeToConnectionOperation } from "./generate-data-from-data-shape-to-connection/GenerateDataFromDataShapeToConnectionOperation.js";
import { GenerateEnhancedQueryResultsOperation } from "./generate-enhanced-query-results/GenerateEnhancedQueryResultsOperation.js";
import { ExecuteRunAnalysisOperation } from "./execute-run-analysis/ExecuteRunAnalysisOperation.js";
import { GenerateQueriesFromSMLOperation } from "./generate-queries-from-sml/GenerateQueriesFromSMLOperation.js";
import { GenerateQueriesFromModelOperation } from "./generate-queries-from-model/GenerateQueriesFromModelOperation.js";
import { GenerateSharedModelPlanOperation } from "./generate-shared-model-plan/GenerateSharedModelPlanOperation.js";
import { ApplySharedModelPlanOptionOperation } from "./apply-shared-model-plan-option/ApplySharedModelPlanOptionOperation.js";
import { GetDSOCount } from "./get-dso-count/GetDSOCount.js";
import { ExecuteWebServicesOperation } from "./execute-web-services/ExecuteWebServicesOperation.js";
import { VersionOperation } from "./version/VersionOperation.js";
import { OperationRegistry } from "./registry.js";
import { buildServiceRegistry, type ServiceRegistryOptions } from "../services/index.js";
import type { Logger } from "../logging.js";

/**
 * Build an operation registry with default services.
 */
export async function buildRegistry(
  logger: Logger,
  serviceOptions: ServiceRegistryOptions = {}
): Promise<OperationRegistry> {
  const services = await buildServiceRegistry({ ...serviceOptions, logger });
  const registry = new OperationRegistry();
  registry.register(new ExtractAtScaleModelOperation(services, logger));
  registry.register(new GeneratePowerBIFromNamespaceOperation(services, logger));
  registry.register(new GenerateNotebookFromConnectionOperation(services, logger));
  registry.register(new GenerateTableauFromNamespaceOperation(services, logger));
  registry.register(new GenerateReportsFromSMLOperation(services, logger));
  registry.register(new EchoConnectionMetaDataOperation(services, logger));
  registry.register(new GenerateSMLFromConnectionOperation(services, logger));
  registry.register(new GenerateSMLFromDDLOperation(services, logger));
  registry.register(new GenerateSMLFromXMLOperation(services, logger));
  registry.register(new GenerateSMLFromBundleOperation(services, logger));
  registry.register(new GenerateSMLFromTabularOperation(services, logger));
  registry.register(new AnalyzePowerBIDaxGapsOperation(services, logger));
  registry.register(new RebindPowerBIToAtScaleOperation(services, logger));
  registry.register(new RebindExcelToAtScaleOperation(services, logger));
  registry.register(new RebindTableauToAtScaleOperation(services, logger));
  registry.register(new RebindReportsToAtScaleOperation(services, logger));
  registry.register(new AnalyzeTableauHiveGapsOperation(services, logger));
  registry.register(new GenerateSMLFromSsasMultidimensionalOperation(services, logger));
  registry.register(new GenerateReportFromXMLOperation(services, logger));
  registry.register(new GenerateReportFromSMLOperation(services, logger));
  registry.register(new GenerateDCCubeFromSMLOperation(services, logger));
  registry.register(new ApplyStyleToSMLOperation(services, logger));
  registry.register(new GenerateSMLDocsOperation(services, logger));
  registry.register(new CleanUnusedSMLObjectsOperation(services, logger));
  registry.register(new GenerateSharedModelPlanOperation(services, logger));
  registry.register(new ApplySharedModelPlanOptionOperation(services, logger));
  registry.register(new ExtractModelFromSMLOperation(services, logger));
  registry.register(new GenerateNamespaceFromModelOperation(services, logger));
  registry.register(new GenerateMetricsFromModelOperation(services, logger));
  registry.register(new ExecuteSQLOnConnectionOperation(services, logger));
  registry.register(new ExtractDDLFromConnectionOperation(services, logger));
  registry.register(new GenerateExcelFromNamespaceOperation(services, logger));
  registry.register(new ExtractQueryStatsFromAtScaleOperation(services, logger));
  registry.register(new ExtractQueriesFromAtScaleOperation(services, logger));
  registry.register(new ExecuteAtScaleQueryHarnessOperation(services, logger));
  registry.register(new ExecuteQueryOnConnectionOperation(services, logger));
  registry.register(new GenerateAtScaleInstallYamlOperation(services, logger));
  registry.register(new AtScaleListDataSourcesOperation(services, logger));
  registry.register(new AtScaleCreateDataSourceOperation(services, logger));
  registry.register(new AtScaleListReposOperation(services, logger));
  registry.register(new AtScaleCreateRepoOperation(services, logger));
  registry.register(new AtScaleListDeploymentsOperation(services, logger));
  registry.register(new AtScaleDeployCatalogOperation(services, logger));
  registry.register(new AtScaleListModelErrorsOperation(services, logger));
  registry.register(new AtScaleListAggregatesOperation(services, logger));
  registry.register(new AtScaleRebuildAggregatesOperation(services, logger));
  registry.register(new AtScaleListAggregateBuildHistoryOperation(services, logger));
  registry.register(new AtScaleExportAggregatesOperation(services, logger));
  registry.register(new AtScaleImportAggregatesOperation(services, logger));
  registry.register(new GenerateDDLFromAtScaleOperation(services, logger));
  registry.register(new ExtractDataShapeFromConnectionOperation(services, logger));
  registry.register(new GenerateDDLFromDataShapeOperation(services, logger));
  registry.register(new GenerateDataFromDataShapeOperation(services, logger));
  registry.register(new GenerateDataFromDataShapeToConnectionOperation(services, logger));
  registry.register(new GenerateEnhancedQueryResultsOperation(services, logger));
  registry.register(new ExecuteRunAnalysisOperation(services, logger));
  registry.register(new GenerateQueriesFromSMLOperation(services, logger));
  registry.register(new GenerateQueriesFromModelOperation(services, logger));
  registry.register(new GetDSOCount(services, logger));
  // execute-web-services receives the registry itself so it can build the schema
  // dynamically without a circular import back to this file.
  registry.register(new ExecuteWebServicesOperation(services, logger, registry));
  registry.register(new VersionOperation(services, logger));
  return registry;
}
