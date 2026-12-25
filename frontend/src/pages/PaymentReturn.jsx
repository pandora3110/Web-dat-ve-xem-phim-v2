import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";

export default function PaymentReturn() {
  const [searchParams] = useSearchParams();
  const [result, setResult] = useState(null);

  useEffect(() => {
    const verifyPayment = async () => {
      try {
        const queryString = searchParams.toString();
        const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";
        const res = await fetch(`${apiUrl}/payment/vnpay/return?${queryString}`);
        const data = await res.json();
        setResult(data);
      } catch (err) {
        setResult({
          success: false,
          message: "Không thể kết nối tới server để xác thực giao dịch.",
        });
      }
    };

    verifyPayment();
  }, [searchParams]);

  if (!result) {
    return (
      <div style={{ padding: 40, textAlign: "center", color: "#fff", background: "#0d0d0d", minHeight: "100vh" }}>
        <h3>Đang xác thực kết quả thanh toán...</h3>
      </div>
    );
  }

  return (
    <div style={{ padding: 40, textAlign: "center", maxWidth: 500, margin: "0 auto", color: "#fff", background: "#0d0d0d", minHeight: "100vh" }}>
      {result.success ? (
        <>
          <h2 style={{ color: "#16a34a" }}>Thanh toán thành công!</h2>
          <p>Mã đơn đặt vé của bạn: <strong>#{result.bookingId}</strong></p>
          <p>Ghế đã được xác nhận. Chúc bạn xem phim vui vẻ!</p>
        </>
      ) : (
        <>
          <h2 style={{ color: "#dc2626" }}>Thanh toán thất bại</h2>
          <p>{result.message}</p>
        </>
      )}

      <Link
        to="/"
        style={{
          display: "inline-block",
          marginTop: 20,
          padding: "10px 20px",
          background: "#e50914",
          color: "#fff",
          borderRadius: 6,
          textDecoration: "none",
        }}
      >
        Về trang chủ
      </Link>
    </div>
  );
}