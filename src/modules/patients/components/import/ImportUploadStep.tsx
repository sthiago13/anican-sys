import React, { useRef, useState } from "react";
import {
  Alert,
  Button as MantineButton,
  Group,
  Stack,
  Text,
  ThemeIcon,
  UnstyledButton,
} from "@mantine/core";
import { IconAlertCircle, IconDownload, IconUpload } from "@tabler/icons-react";
import { Button } from "../../../../components/UI/Button";

interface ImportUploadStepProps {
  onDownloadTemplate: () => Promise<void> | void;
  onFileSelect: (file: File) => Promise<void> | void;
  onClose: () => void;
}

export const ImportUploadStep: React.FC<ImportUploadStepProps> = ({
  onDownloadTemplate,
  onFileSelect,
  onClose,
}) => {
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void onFileSelect(e.dataTransfer.files[0]);
    }
  };

  return (
    <Stack gap="md" py="xs">
      <Text size="sm" c="dimmed">
        Carga la data histórica de pacientes y sus tutores legales directamente
        desde una hoja de cálculo de Excel.
      </Text>

      <Alert color="orange" icon={<IconAlertCircle size={16} />} radius="md">
        <Text size="xs">
          Para garantizar que los datos se importen de forma correcta, utiliza
          nuestra plantilla oficial. El sistema asociará automáticamente a los
          pacientes con sus representantes por medio de la cédula.
        </Text>
      </Alert>

      <Group justify="center" py="md">
        <MantineButton
          variant="light"
          color="orange"
          leftSection={<IconDownload size={16} />}
          onClick={() => void onDownloadTemplate()}
          radius="md"
        >
          Descargar Plantilla Excel
        </MantineButton>
      </Group>

      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx"
        hidden
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void onFileSelect(e.target.files[0]);
          }
          e.target.value = "";
        }}
      />

      <UnstyledButton
        type="button"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        style={{
          width: "100%",
          border: `2px dashed ${dragOver ? "var(--anican-naranja)" : "var(--anican-border)"}`,
          borderRadius: 12,
          padding: "40px 20px",
          textAlign: "center",
          cursor: "pointer",
          backgroundColor: dragOver
            ? "color-mix(in srgb, var(--anican-naranja) 6%, transparent)"
            : "transparent",
          transition: "all 0.2s ease",
        }}
      >
        <Stack align="center" gap="xs">
          <ThemeIcon variant="subtle" color="orange" size="xl" radius="xl">
            <IconUpload size={24} />
          </ThemeIcon>
          <Text fw={600} size="sm" c="var(--anican-azul-oscuro)">
            Arrastra tu archivo Excel aquí o haz clic para buscar
          </Text>
          <Text size="xs" c="dimmed">
            Soporta archivos .xlsx (máx. 10 MB)
          </Text>
        </Stack>
      </UnstyledButton>

      <Group justify="flex-end" mt="md">
        <Button variant="outline" color="gray" onClick={onClose}>
          Cerrar
        </Button>
      </Group>
    </Stack>
  );
};
