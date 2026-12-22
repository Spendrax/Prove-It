import { useState } from "react";
import { useSession } from "./hooks/useSession";
import { Login } from "./components/Login";
import { NewPassword } from "./components/NewPassword";
import { Home } from "./components/Home";
import { EventPage } from "./components/EventPage";
import { Toaster } from "./components/Toaster";

export function App() {
  const { session, loading, recovering, doneRecovering } = useSession();
  return (
    <>
      {loading ? null : recovering ? (
        <NewPassword onDone={doneRecovering} />
      ) : session ? (
        <SignedIn userId={session.user.id} />
      ) : (
        <Login />
      )}
      <Toaster />
    </>
  );
}

function SignedIn({ userId }: { userId: string }) {
  const [openEvent, setOpenEvent] = useState<number | null>(null);
  return openEvent === null ? (
    <Home onOpen={setOpenEvent} />
  ) : (
    <EventPage key={openEvent} id={openEvent} userId={userId} onBack={() => setOpenEvent(null)} onOpen={setOpenEvent} />
  );
}
