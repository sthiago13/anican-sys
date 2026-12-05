import React, { useState } from 'react';
import { Stack, NavLink, Text, Group, Box, Divider, ActionIcon, ScrollArea } from '@mantine/core';
import {
  IconDashboard,
  IconUsers,
  IconHeartHandshake,
  IconSettings,
  IconUserPlus,
  IconLogout,
  IconStethoscope,
  IconShieldLock,
  IconClipboardList,
  IconAddressBook,
  IconPresentationAnalytics,
  IconWallet,
} from '@tabler/icons-react';
import { Link, useLocation } from 'react-router-dom';
import { BrandIdentity } from './BrandIdentity';
import { ConfirmModal } from '../UI/ConfirmModal';
import { supabase } from '../../config/supabase';
import { useAuth } from '../../modules/auth/hooks/useAuth';
import { usePermissions } from '../../modules/auth/hooks/usePermissions';

export interface SidebarProps {
  onNavigate?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onNavigate }) => {
  const [logoutModalOpened, setLogoutModalOpened] = useState(false);
  const location = useLocation();
  const { user, perfil } = useAuth();

  const getInitials = (nombres?: string) => {
    if (!nombres) return "US";
    const parts = nombres.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  };

  const { canViewCaja, canManageUsers } = usePermissions();

  const menuSections = [
    {
      title: 'Operación',
      items: [
        { value: '/', label: 'Panel de Control', icon: <IconDashboard size={18} stroke={1.5} /> },
        { value: '/pacientes', label: 'Pacientes', icon: <IconUsers size={18} stroke={1.5} /> },
        { value: '/representantes', label: 'Representantes', icon: <IconAddressBook size={18} stroke={1.5} /> },
        { value: '/registro', label: 'Nuevo Registro', icon: <IconUserPlus size={18} stroke={1.5} /> },
      ],
    },
    {
      title: 'Finanzas',
      items: [
        { value: '/donaciones', label: 'Donaciones', icon: <IconHeartHandshake size={18} stroke={1.5} /> },
        ...(canViewCaja ? [{ value: '/caja', label: 'Caja', icon: <IconWallet size={18} stroke={1.5} /> }] : []),
        { value: '/reportes', label: 'Reportes', icon: <IconPresentationAnalytics size={18} stroke={1.5} /> },
      ],
    },
    {
      title: 'Catálogos',
      items: [
        { value: '/diagnosticos', label: 'Diagnósticos', icon: <IconStethoscope size={18} stroke={1.5} /> },
        { value: '/ayudas', label: 'Catálogo de Ayudas', icon: <IconClipboardList size={18} stroke={1.5} /> },
      ],
    },
    {
      title: 'Administración',
      items: [
        ...(canManageUsers ? [{ value: '/usuarios', label: 'Usuarios', icon: <IconShieldLock size={18} stroke={1.5} /> }] : []),
        { value: '/configuracion', label: 'Configuración', icon: <IconSettings size={18} stroke={1.5} /> },
      ],
    },
  ].filter((section) => section.items.length > 0);

  const handleConfirmLogout = async () => {
    setLogoutModalOpened(false);
    await supabase.auth.signOut();
  };

  return (
    <>
      <Box
        style={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Brand Header — Identidad Institucional Dinámica */}
        <Box p="lg">
          <BrandIdentity />
        </Box>

        <Divider mb="xs" color="var(--anican-border)" />

        {/* Navigation Items */}
        <ScrollArea style={{ flex: 1 }} type="auto">
          <Stack component="nav" aria-label="Navegación principal" gap="sm" p="md">
            {menuSections.map((section) => (
              <Stack key={section.title} gap={4}>
                <Text
                  size="xs"
                  fw={700}
                  c="dimmed"
                  tt="uppercase"
                  px="xs"
                  style={{ letterSpacing: '0.06em' }}
                >
                  {section.title}
                </Text>
                {section.items.map((item) => {
                  const isActive = location.pathname === item.value;
                  return (
                    <NavLink
                      key={item.value}
                      component={Link}
                      to={item.value}
                      active={isActive}
                      label={item.label}
                      leftSection={item.icon}
                      onClick={() => onNavigate?.()}
                      color="orange"
                      variant="light"
                      styles={{
                        root: {
                          borderRadius: 8,
                          fontWeight: isActive ? 600 : 500,
                          transition: 'background-color 0.15s ease, color 0.15s ease',
                        },
                      }}
                    />
                  );
                })}
              </Stack>
            ))}
          </Stack>
        </ScrollArea>

        <Divider color="var(--anican-border)" />

        {/* User Footer */}
        <Group p="md" gap="sm" wrap="nowrap">
          <Box
            style={{
              width: 38,
              height: 38,
              borderRadius: '50%',
              background: 'var(--anican-azul-claro-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: 13,
              color: 'var(--anican-azul-oscuro)',
              flexShrink: 0,
            }}
          >
            {getInitials(perfil?.nombres)}
          </Box>
          <div style={{ flex: 1, overflow: 'hidden' }}>
            <Text size="sm" fw={700} c="var(--anican-azul-oscuro)" truncate>
              {perfil?.nombres || 'Cargando…'}
            </Text>
            <Text size="xs" c="dimmed" truncate>
              {user?.email || '—'}
            </Text>
          </div>
          <ActionIcon 
            variant="subtle" 
            color="red" 
            onClick={() => setLogoutModalOpened(true)}
            aria-label="Cerrar sesión"
          >
            <IconLogout size={20} stroke={1.5} />
          </ActionIcon>
        </Group>
      </Box>

      <ConfirmModal
        opened={logoutModalOpened}
        onClose={() => setLogoutModalOpened(false)}
        onConfirm={handleConfirmLogout}
        title="Cerrar sesión"
        message="¿Estás seguro de que deseas cerrar sesión? Tendrás que volver a ingresar tus credenciales para acceder al panel."
        confirmLabel="Cerrar sesión"
        confirmColor="red"
      />
    </>
  );
};
