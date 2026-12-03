"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { config } from "@/lib/config";
import { connectWallet, getAdena, getConnectedAddress, WalletError } from "@/lib/wallet";

type WalletState = {
  address: string | null;
  hasAdena: boolean | null; // null until checked in the browser
  connecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
};

const WalletContext = createContext<WalletState | null>(null);

const STORAGE_KEY = "manyhands:connected";

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [hasAdena, setHasAdena] = useState<boolean | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Adena injects window.adena after page load; check a few times.
  useEffect(() => {
    let tries = 0;
    let cancelled = false;
    const check = async () => {
      if (cancelled) return;
      const a = getAdena();
      if (a) {
        setHasAdena(true);
        if (localStorage.getItem(STORAGE_KEY) === "1") {
          const addr = await getConnectedAddress();
          if (!cancelled) setAddress(addr);
        }
        // Follow account switches only while this app is connected, so a
        // switch in Adena does not undo "Disconnect".
        a.On?.("changedAccount", () => {
          if (localStorage.getItem(STORAGE_KEY) !== "1") return;
          getConnectedAddress().then((addr) => !cancelled && setAddress(addr));
        });
        // Say so as soon as the wallet leaves the configured network. Every
        // transaction also re-checks the network before it is signed.
        a.On?.("changedNetwork", () => {
          if (localStorage.getItem(STORAGE_KEY) !== "1") return;
          a.GetNetwork()
            .then((net) => {
              if (cancelled) return;
              setError(
                net.status === "success" && net.data?.chainId === config.chainId
                  ? null
                  : `Your wallet is on a different network. Switch Adena to ${config.chainName}.`,
              );
            })
            .catch(() => {});
        });
        return;
      }
      if (++tries < 6) setTimeout(check, 400);
      else setHasAdena(false);
    };
    check();
    return () => {
      cancelled = true;
    };
  }, []);

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const addr = await connectWallet();
      setAddress(addr);
      localStorage.setItem(STORAGE_KEY, "1");
    } catch (e) {
      setError(e instanceof WalletError || e instanceof Error ? e.message : "Could not connect the wallet.");
    } finally {
      setConnecting(false);
    }
  }, []);

  // Adena has no programmatic disconnect; forget the session in this app.
  const disconnect = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setAddress(null);
  }, []);

  return (
    <WalletContext.Provider value={{ address, hasAdena, connecting, error, connect, disconnect }}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet(): WalletState {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used inside WalletProvider");
  return ctx;
}
