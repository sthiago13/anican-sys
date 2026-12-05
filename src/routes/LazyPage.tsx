import { Suspense, type ReactNode } from "react";
import { Center, Loader } from "@mantine/core";

export function LazyPage({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <Center style={{ height: "60vh" }}>
          <Loader color="orange" size="lg" type="bars" />
        </Center>
      }
    >
      {children}
    </Suspense>
  );
}
