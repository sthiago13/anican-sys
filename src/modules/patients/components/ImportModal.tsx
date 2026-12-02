import React from "react";
import {
  Alert,
  Group,
  Loader,
  Modal,
  Stack,
  Text,
  ThemeIcon,
} from "@mantine/core";
import { IconAlertCircle, IconUsers } from "@tabler/icons-react";
import { usePatientImport } from "../hooks/usePatientImport";
import { ImportConflictsStep } from "./import/ImportConflictsStep";
import { ImportPreviewStep } from "./import/ImportPreviewStep";
import { ImportResultStep } from "./import/ImportResultStep";
import { ImportUploadStep } from "./import/ImportUploadStep";

interface ImportModalProps {
  opened: boolean;
  onClose: () => void;
  onImportSuccess: () => Promise<void> | void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  opened,
  onClose,
  onImportSuccess,
}) => {
  const {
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
  } = usePatientImport({ onClose, onImportSuccess });

  const isCompactModal =
    step === "upload" || step === "loading" || step === "result";

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title={
        <Group gap="xs">
          <ThemeIcon color="orange" size="md" radius="md">
            <IconUsers size={18} />
          </ThemeIcon>
          <Text fw={700} size="lg" c="var(--anican-azul-oscuro)">
            Importador de Pacientes y Representantes
          </Text>
        </Group>
      }
      centered
      radius="md"
      size={isCompactModal ? "md" : "auto"}
      overlayProps={{
        backgroundOpacity: 0.55,
      }}
    >
      {errorMessage && (
        <Alert
          role="alert"
          color="red"
          icon={<IconAlertCircle size={16} />}
          radius="md"
          mb="md"
          withCloseButton
          onClose={clearError}
        >
          <Text size="xs" fw={500}>
            {errorMessage}
          </Text>
        </Alert>
      )}

      {step === "upload" && (
        <ImportUploadStep
          onDownloadTemplate={handleDownloadTemplate}
          onFileSelect={handleFileUpload}
          onClose={handleClose}
        />
      )}

      {step === "preview" && (
        <ImportPreviewStep
          records={records}
          totalValid={totalValid}
          totalInvalid={totalInvalid}
          permissionsLoading={permissionsLoading}
          onBackToUpload={() => goToStep("upload")}
          onClose={handleClose}
          onCheckConflicts={checkForConflicts}
        />
      )}

      {step === "conflicts" && (
        <ImportConflictsStep
          repConflicts={repConflicts}
          pacConflicts={pacConflicts}
          diagConflicts={diagConflicts}
          diagOptions={diagSelectOptions}
          canManageCatalogs={canManageCatalogs}
          confirmDisabled={
            permissionsLoading || hasUnresolvedDiags || hasForbiddenNewDiags
          }
          onRepResolutionChange={handleRepResolutionChange}
          onPacResolutionChange={handlePacResolutionChange}
          onDiagResolutionChange={handleDiagResolutionChange}
          onDiagSelectChange={handleDiagSelectChange}
          onBackToPreview={() => goToStep("preview")}
          onClose={handleClose}
          onConfirmImport={confirmImport}
        />
      )}

      {step === "loading" && (
        <Stack align="center" gap="md" py="xl">
          <Loader color="orange" size="xl" type="bars" />
          <Text size="sm" fw={500} c="var(--anican-azul-oscuro)">
            {loadingText}
          </Text>
          <Text size="xs" c="dimmed">
            Por favor, no cierres esta ventana.
          </Text>
        </Stack>
      )}

      {step === "result" && (
        <ImportResultStep summary={importSummary} onClose={handleClose} />
      )}
    </Modal>
  );
};
