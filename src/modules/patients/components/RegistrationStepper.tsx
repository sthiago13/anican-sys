import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Stepper, Group, Stack, Card, Divider } from "@mantine/core";
import { IconUser, IconStethoscope, IconCheck } from "@tabler/icons-react";
import { notifications } from "@mantine/notifications";
import { useNavigate } from "react-router-dom";
import { Button } from "../../../components/UI/Button";
import { PageTitle } from "../../../components/UI/PageTitle";
import { type Representante, type Diagnostico } from "../types";
import { supabase } from "../../../config/supabase";
import { formatLocalDate } from "../../../utils/date";
import { RepresentativeModal } from "../../representatives/components/RepresentativeModal";
import { RepresentativeStep } from "./registration/RepresentativeStep";
import { PatientStep } from "./registration/PatientStep";
import { RegistrationSummaryStep } from "./registration/RegistrationSummaryStep";
import { RegistrationSuccessCard } from "./registration/RegistrationSuccessCard";

export const RegistrationStepper: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [active, setActive] = useState(0);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { data: diagnosticos = [] } = useQuery({
    queryKey: ["diagnosticos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("diagnosticos")
        .select("*")
        .order("nombre", { ascending: true });
      if (error) throw error;
      return (data || []) as Diagnostico[];
    },
    staleTime: 1000 * 60 * 10,
  });

  const { data: representantesList = [] } = useQuery({
    queryKey: ["representantes", "select-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("representantes")
        .select("*")
        .order("nombres", { ascending: true });
      if (error) throw error;
      return (data || []) as Representante[];
    },
  });

  // Paso 1: Representante
  const [cedula, setCedula] = useState("");
  const [repNombres, setRepNombres] = useState("");
  const [telefono1, setTelefono1] = useState("");
  const [telefono2, setTelefono2] = useState("");
  const [residencia, setResidencia] = useState("");

  // Estado para asociar representante existente
  const [isExistingRepresentative, setIsExistingRepresentative] =
    useState(false);
  const [selectedRepId, setSelectedRepId] = useState<string | null>(null);
  const [editModalOpened, setEditModalOpened] = useState(false);

  // Paso 2: Paciente
  const [pacNombres, setPacNombres] = useState("");
  const [pacApellidos, setPacApellidos] = useState("");
  const [fechaNacimiento, setFechaNacimiento] = useState<Date | null>(null);
  const [diagnostico, setDiagnostico] = useState("");
  const [sexo, setSexo] = useState<string | null>(null);
  const [estado, setEstado] = useState<string | null>("Activo");

  // Validation
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [lastRegistered, setLastRegistered] = useState<{
    patientName: string;
    representativeName: string;
    representativeId: string;
  } | null>(null);

  const resetRepFields = () => {
    setCedula("");
    setRepNombres("");
    setTelefono1("");
    setTelefono2("");
    setResidencia("");
  };

  const resetPatientFields = () => {
    setPacNombres("");
    setPacApellidos("");
    setFechaNacimiento(null);
    setDiagnostico("");
    setSexo(null);
    setEstado("Activo");
  };

  const handleRegisterAnother = () => {
    resetRepFields();
    resetPatientFields();
    setIsExistingRepresentative(false);
    setSelectedRepId(null);
    setLastRegistered(null);
    setErrors({});
    setSubmitError(null);
    setActive(0);
    setSuccess(false);
  };

  const handleRegisterSameRep = () => {
    if (lastRegistered) {
      setIsExistingRepresentative(true);
      setSelectedRepId(lastRegistered.representativeId);
    }
    resetPatientFields();
    setErrors({});
    setSubmitError(null);
    setActive(1);
    setSuccess(false);
  };

  const handleToggleExisting = (checked: boolean) => {
    setIsExistingRepresentative(checked);
    setSelectedRepId(null);
    resetRepFields();
    setErrors({});
  };

  const handleSelectExistingRep = (val: string | null) => {
    setSelectedRepId(val);
    const rep = representantesList.find((r) => r.id === val);
    if (rep) {
      setCedula(rep.cedula || "");
      setRepNombres(rep.nombres || "");
      setTelefono1(rep.telefono_1 || "");
      setTelefono2(rep.telefono_2 || "");
      setResidencia(rep.residencia || "");
    } else {
      resetRepFields();
    }
    setErrors({});
  };

  const validateStep1 = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (isExistingRepresentative) {
      if (!selectedRepId) {
        newErrors.selectedRepId =
          "Debe seleccionar un representante registrado";
      }
    } else {
      if (!cedula.trim()) newErrors.cedula = "La cédula es obligatoria";
      if (!repNombres.trim())
        newErrors.repNombres = "El nombre es obligatorio";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateStep2 = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!pacNombres.trim())
      newErrors.pacNombres = "Los nombres son obligatorios";
    if (!pacApellidos.trim())
      newErrors.pacApellidos = "Los apellidos son obligatorios";
    if (!fechaNacimiento)
      newErrors.fechaNacimiento = "La fecha de nacimiento es obligatoria";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (active === 0 && validateStep1()) {
      setActive(1);
      setErrors({});
    } else if (active === 1 && validateStep2()) {
      setActive(2);
      setErrors({});
    }
  };

  const handleBack = () => {
    setActive((prev) => Math.max(0, prev - 1));
    setErrors({});
  };

  const handleSubmit = async () => {
    setSubmitError(null);
    setLoading(true);

    let finalRepId = selectedRepId;
    let insertedRep: Representante | null = null;

    try {
      if (!isExistingRepresentative) {
        const representanteData = {
          cedula: cedula.trim(),
          nombres: repNombres.trim(),
          telefono_1: telefono1.trim() || null,
          telefono_2: telefono2.trim() || null,
          residencia: residencia.trim() || null,
        };

        const { data: repData, error: repError } = await supabase
          .from("representantes")
          .insert([representanteData])
          .select()
          .single();

        if (repError) {
          throw new Error(
            `Error al registrar el representante: ${repError.message}`,
          );
        }

        if (!repData) {
          throw new Error(
            "No se recibió la confirmación del representante registrado.",
          );
        }

        insertedRep = repData as Representante;
        finalRepId = insertedRep.id;
      }

      if (!finalRepId) {
        throw new Error(
          "No se ha definido un representante válido para el paciente.",
        );
      }

      const fechaNacStr = fechaNacimiento
        ? formatLocalDate(fechaNacimiento)
        : "";
      const pacienteData = {
        nombres: pacNombres.trim(),
        apellidos: pacApellidos.trim(),
        fecha_nacimiento: fechaNacStr,
        id_diagnostico: diagnostico || null,
        sexo: sexo || null,
        estado: estado || "Activo",
        id_representante: finalRepId,
      };

      const { data: pacData, error: pacError } = await supabase
        .from("pacientes")
        .insert([pacienteData])
        .select()
        .single();

      if (pacError) {
        throw pacError;
      }

      if (!pacData) {
        throw new Error(
          "No se recibió la confirmación del paciente registrado.",
        );
      }

      const patientFullName = `${pacNombres.trim()} ${pacApellidos.trim()}`;
      const representativeFullName =
        insertedRep?.nombres || repNombres.trim();

      void queryClient.invalidateQueries({ queryKey: ["pacientes"] });
      void queryClient.invalidateQueries({ queryKey: ["representantes"] });
      void queryClient.invalidateQueries({ queryKey: ["reports_data"] });

      setLastRegistered({
        patientName: patientFullName,
        representativeName: representativeFullName,
        representativeId: finalRepId,
      });
      setSuccess(true);

      notifications.show({
        title: "Registro completado",
        message: `${patientFullName} fue registrado correctamente.`,
        color: "teal",
      });
    } catch (err: unknown) {
      console.error("Error en el proceso de registro:", err);

      if (!isExistingRepresentative && insertedRep && insertedRep.id) {
        try {
          await supabase
            .from("representantes")
            .delete()
            .eq("id", insertedRep.id);
        } catch (cleanupErr) {
          console.error(
            "Error al limpiar el representante huérfano:",
            cleanupErr,
          );
        }
      }

      const errorMessage =
        err instanceof Error
          ? err.message
          : "Ocurrió un error inesperado al guardar los datos.";
      setSubmitError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <RegistrationSuccessCard
        patientName={lastRegistered?.patientName ?? ""}
        representativeName={lastRegistered?.representativeName ?? ""}
        onRegisterAnother={handleRegisterAnother}
        onRegisterSameRep={handleRegisterSameRep}
        onGoToPatients={() => navigate("/pacientes")}
      />
    );
  }

  return (
    <Stack gap="xl" className="anican-fade-in">
      <PageTitle
        title="Nuevo Registro"
        description="Registra un representante y su paciente en el sistema Anican"
      />

      <Card withBorder radius="md" p="xl" shadow="sm">
        <Stepper
          active={active}
          color="orange"
          className="anican-stepper"
          styles={{
            stepLabel: { fontWeight: 600 },
            stepDescription: { fontSize: 12 },
          }}
        >
          <Stepper.Step
            label="Representante"
            description="Datos del tutor legal"
            icon={<IconUser size={18} />}
          >
            <RepresentativeStep
              isExistingRepresentative={isExistingRepresentative}
              onToggleExisting={handleToggleExisting}
              representantesList={representantesList}
              selectedRepId={selectedRepId}
              onSelectExistingRep={handleSelectExistingRep}
              onOpenEditModal={() => setEditModalOpened(true)}
              cedula={cedula}
              onChangeCedula={setCedula}
              repNombres={repNombres}
              onChangeRepNombres={setRepNombres}
              telefono1={telefono1}
              onChangeTelefono1={setTelefono1}
              telefono2={telefono2}
              onChangeTelefono2={setTelefono2}
              residencia={residencia}
              onChangeResidencia={setResidencia}
              errors={errors}
            />
          </Stepper.Step>

          <Stepper.Step
            label="Paciente"
            description="Datos del niño(a)"
            icon={<IconStethoscope size={18} />}
          >
            <PatientStep
              pacNombres={pacNombres}
              onChangePacNombres={setPacNombres}
              pacApellidos={pacApellidos}
              onChangePacApellidos={setPacApellidos}
              fechaNacimiento={fechaNacimiento}
              onChangeFechaNacimiento={setFechaNacimiento}
              diagnostico={diagnostico}
              onChangeDiagnostico={setDiagnostico}
              diagnosticos={diagnosticos}
              sexo={sexo}
              onChangeSexo={setSexo}
              estado={estado}
              onChangeEstado={setEstado}
              errors={errors}
            />
          </Stepper.Step>

          <Stepper.Completed>
            <RegistrationSummaryStep
              submitError={submitError}
              cedula={cedula}
              repNombres={repNombres}
              telefono1={telefono1}
              telefono2={telefono2}
              residencia={residencia}
              pacNombres={pacNombres}
              pacApellidos={pacApellidos}
              fechaNacimiento={fechaNacimiento}
              diagnostico={diagnostico}
              diagnosticos={diagnosticos}
              sexo={sexo}
              estado={estado}
            />
          </Stepper.Completed>
        </Stepper>

        <Divider my="xl" />

        <Group justify="space-between">
          <Button
            variant="outline"
            color="gray"
            onClick={handleBack}
            disabled={active === 0 || loading}
          >
            Anterior
          </Button>

          {active < 2 ? (
            <Button onClick={handleNext} disabled={loading}>
              Siguiente
            </Button>
          ) : (
            <Button
              color="teal"
              leftSection={!loading && <IconCheck size={16} />}
              onClick={handleSubmit}
              loading={loading}
            >
              Confirmar Registro
            </Button>
          )}
        </Group>
      </Card>

      <RepresentativeModal
        opened={editModalOpened}
        onClose={() => setEditModalOpened(false)}
        onSave={async (repData) => {
          if (!selectedRepId) return;
          const { error } = await supabase
            .from("representantes")
            .update({
              cedula: repData.cedula,
              nombres: repData.nombres,
              telefono_1: repData.telefono_1 || null,
              telefono_2: repData.telefono_2 || null,
              residencia: repData.residencia || null,
            })
            .eq("id", selectedRepId);
          if (error) throw error;

          void queryClient.invalidateQueries({
            queryKey: ["representantes"],
          });

          setCedula(repData.cedula);
          setRepNombres(repData.nombres);
          setTelefono1(repData.telefono_1 || "");
          setTelefono2(repData.telefono_2 || "");
          setResidencia(repData.residencia || "");
        }}
        representante={
          representantesList.find((r) => r.id === selectedRepId) || null
        }
      />
    </Stack>
  );
};
