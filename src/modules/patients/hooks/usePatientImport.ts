import { useState, useMemo, useCallback } from "react";
import { supabase } from "../../../config/supabase";
import { getErrorMessage } from "../../../utils/error";
import { usePermissions } from "../../auth/hooks/usePermissions";
import {
  INITIAL_IMPORT_SUMMARY,
  buildImportBatchPayload,
  detectImportConflicts,
  downloadImportTemplate,
  normalizeImportSummary,
  readImportExcelFile,
} from "../utils/importBatch";
import {
  type DbDiagnosisOption,
  type DiagnosisConflict,
  type ImportSummary,
  type ParsedRecord,
  type PatientConflict,
  type RepresentativeConflict,
  type VerifyConflictsResponse,
} from "../utils/importParser";

export type ImportStep = "upload" | "preview" | "conflicts" | "loading" | "result";

export interface DiagSelectOption {
  value: string;
  label: string;
}

interface UsePatientImportOptions {
  onClose: () => void;
  onImportSuccess: () => Promise<void> | void;
}

export function usePatientImport({
  onClose,
  onImportSuccess,
}: UsePatientImportOptions) {
  const { canManageCatalogs, loading: permissionsLoading } = usePermissions();

  const [step, setStep] = useState<ImportStep>("upload");
  const [records, setRecords] = useState<ParsedRecord[]>([]);
  const [repConflicts, setRepConflicts] = useState<RepresentativeConflict[]>([]);
  const [pacConflicts, setPacConflicts] = useState<PatientConflict[]>([]);
  const [diagConflicts, setDiagConflicts] = useState<DiagnosisConflict[]>([]);
  const [dbDiagnosticos, setDbDiagnosticos] = useState<DbDiagnosisOption[]>([]);
  const [importSummary, setImportSummary] = useState<ImportSummary>(
    INITIAL_IMPORT_SUMMARY,
  );
  const [loadingText, setLoadingText] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const resetState = useCallback(() => {
    setStep("upload");
    setRecords([]);
    setRepConflicts([]);
    setPacConflicts([]);
    setDiagConflicts([]);
    setDbDiagnosticos([]);
    setImportSummary(INITIAL_IMPORT_SUMMARY);
    setErrorMessage(null);
  }, []);

  const handleClose = useCallback(() => {
    resetState();
    onClose();
  }, [onClose, resetState]);

  const clearError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  const goToStep = useCallback((nextStep: "upload" | "preview") => {
    setErrorMessage(null);
    setStep(nextStep);
  }, []);

  const handleDownloadTemplate = useCallback(async () => {
    setErrorMessage(null);
    try {
      await downloadImportTemplate();
    } catch (err) {
      console.error(err);
      setErrorMessage(
        getErrorMessage(err, "No se pudo generar la plantilla de Excel."),
      );
    }
  }, []);

  const handleFileUpload = useCallback(async (file: File) => {
    setErrorMessage(null);
    try {
      const parsed = await readImportExcelFile(file);
      setRecords(parsed);
      setStep("preview");
    } catch (err) {
      setErrorMessage(
        getErrorMessage(
          err,
          "Ocurrió un error leyendo el archivo Excel. Asegúrate de que sea un archivo .xlsx válido.",
        ),
      );
    }
  }, []);

  const executeImport = useCallback(
    async (
      activeRepConflicts: RepresentativeConflict[],
      activePacConflicts: PatientConflict[],
      activeDiagConflicts: DiagnosisConflict[],
      diagCatalogOverride?: DbDiagnosisOption[],
    ) => {
      setErrorMessage(null);
      setStep("loading");
      setLoadingText("Importando lote de forma transaccional...");

      const validRecords = records.filter((r) => r.isValid);
      const activeCatalog = diagCatalogOverride ?? dbDiagnosticos;

      try {
        const { batchRecords, resolutionsPayload } = buildImportBatchPayload(
          validRecords,
          activeCatalog,
          activeRepConflicts,
          activePacConflicts,
          activeDiagConflicts,
        );

        const { data, error } = await supabase.rpc("importar_pacientes_lote", {
          p_registros: batchRecords,
          p_resoluciones: resolutionsPayload,
        });

        if (error) throw error;

        setImportSummary(normalizeImportSummary(data));
        setStep("result");

        if (onImportSuccess) {
          await onImportSuccess();
        }
      } catch (err) {
        console.error(err);
        setErrorMessage(
          getErrorMessage(
            err,
            "Ocurrió un error al guardar los datos en la base de datos. No se aplicaron cambios parciales.",
          ),
        );
        const hasConflicts =
          activeRepConflicts.length > 0 ||
          activePacConflicts.length > 0 ||
          activeDiagConflicts.length > 0;
        setStep(hasConflicts ? "conflicts" : "preview");
      }
    },
    [dbDiagnosticos, onImportSuccess, records],
  );

  const checkForConflicts = useCallback(async () => {
    setErrorMessage(null);
    const validRecords = records.filter((r) => r.isValid);
    if (validRecords.length === 0) {
      setErrorMessage("No hay registros válidos para importar.");
      return;
    }

    setStep("loading");
    setLoadingText("Comprobando registros existentes en la base de datos...");

    try {
      const rpcRecords = validRecords.map((r) => ({
        index: r.index,
        rep: r.rep,
        pac: {
          nombres: r.pac.nombres,
          apellidos: r.pac.apellidos,
          fecha_nacimiento: r.pac.fecha_nacimiento,
        },
      }));

      const { data, error } = await supabase.rpc(
        "verificar_conflictos_importacion",
        { p_registros: rpcRecords },
      );

      if (error) throw error;

      const detected = detectImportConflicts(
        validRecords,
        (data ?? {}) as VerifyConflictsResponse,
        canManageCatalogs,
      );

      setDbDiagnosticos(detected.diagList);
      setRepConflicts(detected.repConflicts);
      setPacConflicts(detected.pacConflicts);
      setDiagConflicts(detected.diagConflicts);

      const hasConflicts =
        detected.repConflicts.length > 0 ||
        detected.pacConflicts.length > 0 ||
        detected.diagConflicts.length > 0;

      if (hasConflicts) {
        setStep("conflicts");
      } else {
        await executeImport(
          detected.repConflicts,
          detected.pacConflicts,
          detected.diagConflicts,
          detected.diagList,
        );
      }
    } catch (err) {
      console.error(err);
      setErrorMessage(
        getErrorMessage(
          err,
          "Error verificando colisiones de registros en la base de datos.",
        ),
      );
      setStep("preview");
    }
  }, [canManageCatalogs, executeImport, records]);

  const confirmImport = useCallback(
    () => executeImport(repConflicts, pacConflicts, diagConflicts),
    [diagConflicts, executeImport, pacConflicts, repConflicts],
  );

  const handleRepResolutionChange = useCallback(
    (cedula: string, resolution: "UPDATE" | "KEEP_EXISTING") => {
      setRepConflicts((prev) =>
        prev.map((item) =>
          item.cedula === cedula ? { ...item, resolution } : item,
        ),
      );
    },
    [],
  );

  const handlePacResolutionChange = useCallback(
    (excelIndex: number, resolution: "SKIP" | "DUPLICATE") => {
      setPacConflicts((prev) =>
        prev.map((item) =>
          item.excelIndex === excelIndex ? { ...item, resolution } : item,
        ),
      );
    },
    [],
  );

  const handleDiagResolutionChange = useCallback(
    (normalizedKey: string, resolution: "MAP_EXISTING" | "CREATE_NEW") => {
      setDiagConflicts((prev) =>
        prev.map((item) =>
          item.normalizedKey === normalizedKey ? { ...item, resolution } : item,
        ),
      );
    },
    [],
  );

  const handleDiagSelectChange = useCallback(
    (normalizedKey: string, selectedDiagId: string) => {
      setDiagConflicts((prev) =>
        prev.map((item) =>
          item.normalizedKey === normalizedKey
            ? { ...item, selectedDiagId }
            : item,
        ),
      );
    },
    [],
  );

  const diagSelectOptions = useMemo<DiagSelectOption[]>(
    () =>
      dbDiagnosticos.map((item) => ({
        value: item.id,
        label: item.nombre,
      })),
    [dbDiagnosticos],
  );

  const totalValid = useMemo(
    () => records.reduce((acc, r) => acc + (r.isValid ? 1 : 0), 0),
    [records],
  );
  const totalInvalid = records.length - totalValid;

  const hasUnresolvedDiags = useMemo(
    () =>
      diagConflicts.some(
        (d) => d.resolution === "MAP_EXISTING" && !d.selectedDiagId,
      ),
    [diagConflicts],
  );
  const hasForbiddenNewDiags =
    !canManageCatalogs &&
    diagConflicts.some((d) => d.resolution === "CREATE_NEW");

  return {
    step,
    records,
    repConflicts,
    pacConflicts,
    diagConflicts,
    diagSelectOptions,
    importSummary,
    loadingText,
    errorMessage,
    canManageCatalogs,
    permissionsLoading,
    totalValid,
    totalInvalid,
    hasUnresolvedDiags,
    hasForbiddenNewDiags,
    clearError,
    goToStep,
    handleClose,
    handleDownloadTemplate,
    handleFileUpload,
    checkForConflicts,
    confirmImport,
    handleRepResolutionChange,
    handlePacResolutionChange,
    handleDiagResolutionChange,
    handleDiagSelectChange,
  };
}
