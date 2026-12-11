import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { AuthProvider } from "./context/AuthContext";
import Login from "./components/Login";

jest.mock(
  "react-router-dom",
  () => ({
    Link: ({ to, children, ...props }) => (
      <a href={to} {...props}>
        {children}
      </a>
    ),
    useNavigate: () => jest.fn(),
    useLocation: () => ({ pathname: "/" }),
    Navigate: () => null,
  }),
  { virtual: true }
);

test("renders PT Pindad login page and prefills demo credentials on click", () => {
  localStorage.clear();
  render(
    <AuthProvider>
      <Login />
    </AuthProvider>
  );

  expect(screen.getByText(/Masuk ke Dashboard/i)).toBeInTheDocument();
  const demoBtn = screen.getByRole("button", { name: /Isi Akun Demo/i });
  fireEvent.click(demoBtn);

  expect(screen.getByLabelText(/Username atau Email/i)).toHaveValue("demo");
  expect(screen.getByLabelText(/^Password$/i)).toHaveValue("demo123");
});
