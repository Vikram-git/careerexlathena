import Link from "next/link";
import styles from "@/components/auth/AuthForm.module.css";

export default function VerifyEmailPage() {
  return (
    <div className={styles.shell}>
      <h1 className={styles.title}>Verify email</h1>
      <p className={styles.sub}>
        Local/demo mode marks new accounts verified automatically. In
        production, open the link from your verification email.
      </p>
      <p className={styles.links}>
        <Link href="/login">Continue to login</Link>
      </p>
    </div>
  );
}
