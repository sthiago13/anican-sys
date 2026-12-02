import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../config/supabase";
import { getErrorMessage } from "../../../utils/error";

export interface BrandingData {
  id: number;
  nombre_fundacion: string;
  rif: string;
  correo: string;
  telefono: string;
  telefono_2?: string;
  direccion: string;
  logo_url: string | null;
  favicon_url: string | null;
  updated_at?: string;
  updated_by?: string | null;
}

const DEFAULT_BRANDING: BrandingData = {
  id: 1,
  nombre_fundacion: "Fundación Anican",
  rif: "J-00000000-0",
  correo: "contacto@anican.org",
  telefono: "",
  telefono_2: "",
  direccion: "",
  logo_url: null,
  favicon_url: null,
};

function getStoragePathFromUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parts = url.split("/branding/");
    if (parts.length > 1) {
      return decodeURIComponent(parts[1].split("?")[0]);
    }
  } catch (e) {
    console.error("Error al extraer el path del archivo de branding:", e);
  }
  return null;
}

export function useBranding() {
  const queryClient = useQueryClient();

  const {
    data: branding = DEFAULT_BRANDING,
    isLoading,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: ["configuracion_branding"],
    queryFn: async (): Promise<BrandingData> => {
      const { data, error: fetchErr } = await supabase
        .from("configuracion_branding")
        .select("*")
        .eq("id", 1)
        .maybeSingle();

      if (fetchErr) {
        throw fetchErr;
      }

      return (data as BrandingData | null) ?? DEFAULT_BRANDING;
    },
  });

  // Sincronizar favicon y document.title con el DOM externo
  useEffect(() => {
    if (branding?.nombre_fundacion) {
      document.title = `${branding.nombre_fundacion} - Sistema de Gestión`;
    }

    if (branding?.favicon_url) {
      let link = document.querySelector("link[rel*='icon']") as HTMLLinkElement;
      if (!link) {
        link = document.createElement("link");
        link.rel = "shortcut icon";
        document.getElementsByTagName("head")[0].appendChild(link);
      }
      link.href = branding.favicon_url;
    }
  }, [branding]);

  const updateMutation = useMutation({
    mutationFn: async (updatedFields: Partial<BrandingData>) => {
      const { data: userData } = await supabase.auth.getUser();

      const payload = {
        ...updatedFields,
        updated_at: new Date().toISOString(),
        updated_by: userData?.user?.id || null,
      };

      const { data, error: updateErr } = await supabase
        .from("configuracion_branding")
        .update(payload)
        .eq("id", 1)
        .select()
        .single();

      if (updateErr) {
        throw updateErr;
      }

      return data as BrandingData;
    },
    onSuccess: (data) => {
      if (data) {
        queryClient.setQueryData(["configuracion_branding"], data);
      }
      void queryClient.invalidateQueries({
        queryKey: ["configuracion_branding"],
      });
    },
  });

  const updateBranding = async (updatedFields: Partial<BrandingData>) => {
    try {
      return await updateMutation.mutateAsync(updatedFields);
    } catch (err: unknown) {
      console.error("Error al actualizar branding:", err);
      throw new Error(
        getErrorMessage(
          err,
          "No se pudo actualizar la configuración de branding.",
        ),
        { cause: err },
      );
    }
  };

  const uploadImage = async (
    file: File,
    type: "logo" | "favicon",
  ): Promise<string> => {
    try {
      // 1. Extraer y eliminar la imagen previa si existe en el bucket de storage
      const currentUrl =
        type === "logo" ? branding.logo_url : branding.favicon_url;
      const oldStoragePath = getStoragePathFromUrl(currentUrl);

      if (oldStoragePath) {
        await supabase.storage.from("branding").remove([oldStoragePath]);
      }

      // 2. Subir la nueva imagen al bucket
      const fileExt = file.name.split(".").pop()?.toLowerCase() || "png";
      const fileName = `${type}_${Date.now()}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadErr } = await supabase.storage
        .from("branding")
        .upload(filePath, file, {
          upsert: true,
          cacheControl: "3600",
        });

      if (uploadErr) {
        throw uploadErr;
      }

      const { data: publicUrlData } = supabase.storage
        .from("branding")
        .getPublicUrl(filePath);

      const publicUrl = publicUrlData.publicUrl;

      // 3. Actualizar la columna correspondiente en la base de datos
      const fieldToUpdate =
        type === "logo" ? { logo_url: publicUrl } : { favicon_url: publicUrl };
      await updateBranding(fieldToUpdate);

      return publicUrl;
    } catch (err: unknown) {
      console.error(`Error al subir ${type}:`, err);
      throw new Error(
        getErrorMessage(err, `No se pudo subir la imagen de ${type}.`),
        { cause: err },
      );
    }
  };

  const error = queryError
    ? getErrorMessage(queryError, "Error al cargar la configuración de branding")
    : updateMutation.error
      ? getErrorMessage(
          updateMutation.error,
          "No se pudo actualizar la configuración de branding.",
        )
      : null;

  return {
    branding,
    loading: isLoading,
    error,
    refetch,
    updateBranding,
    uploadImage,
  };
}
