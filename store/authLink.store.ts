import { create } from 'zustand';

/** What became of the last sign-in link that was opened.
 *
 *  · `working`   — being checked; screens hold a spinner instead of
 *                  showing a sign-in form to someone about to be let in
 *  · `confirmed` — the email is confirmed, but this phone can't be signed
 *                  in from the link (it wasn't the one that signed up)
 *  · `expired`   — too old, already used, or not one of ours
 *  · `failed`    — couldn't be checked, most likely no connection */
export type AuthLinkStatus = 'idle' | 'working' | 'confirmed' | 'expired' | 'failed';

type AuthLinkState = {
  status: AuthLinkStatus;
  /** The link was for a new password, not for confirming an email. */
  recovery: boolean;
  set: (status: AuthLinkStatus, recovery?: boolean) => void;
};

export const useAuthLinkStore = create<AuthLinkState>((set) => ({
  status: 'idle',
  recovery: false,
  set: (status, recovery = false) => set({ status, recovery }),
}));
