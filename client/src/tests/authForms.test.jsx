import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { AuthProvider } from '../contexts/AuthContext';
import * as apiModule from '../services/api';

vi.mock('../services/api', () => ({
  api: {
    post: vi.fn().mockRejectedValue({ message: 'No session' }),
    get: vi.fn().mockResolvedValue({ data: {} }),
  },
  setAccessToken: vi.fn(),
  getAccessToken: vi.fn().mockReturnValue(null),
}));

describe('Frontend Form Validation & Auth UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders login page with email, password inputs, and sign in button', () => {
    render(
      <AuthProvider>
        <BrowserRouter>
          <LoginPage />
        </BrowserRouter>
      </AuthProvider>
    );

    expect(screen.getByPlaceholderText(/developer@example.com/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/••••••••/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('renders registration form with required user fields', () => {
    render(
      <AuthProvider>
        <BrowserRouter>
          <RegisterPage />
        </BrowserRouter>
      </AuthProvider>
    );

    expect(screen.getByPlaceholderText(/John Doe/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/developer@example.com/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/At least 8 characters/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Re-enter password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
  });

  it('validates mismatched passwords on registration form', async () => {
    render(
      <AuthProvider>
        <BrowserRouter>
          <RegisterPage />
        </BrowserRouter>
      </AuthProvider>
    );

    const nameInput = screen.getByPlaceholderText(/John Doe/i);
    const emailInput = screen.getByPlaceholderText(/developer@example.com/i);
    const passwordInput = screen.getByPlaceholderText(/At least 8 characters/i);
    const confirmPasswordInput = screen.getByPlaceholderText(/Re-enter password/i);
    const submitBtn = screen.getByRole('button', { name: /create account/i });

    fireEvent.change(nameInput, { target: { value: 'Alex Developer' } });
    fireEvent.change(emailInput, { target: { value: 'alex@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'Password@123' } });
    fireEvent.change(confirmPasswordInput, { target: { value: 'Mismatch@999' } });

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    });
  });

  it('validates minimum password length on registration form', async () => {
    render(
      <AuthProvider>
        <BrowserRouter>
          <RegisterPage />
        </BrowserRouter>
      </AuthProvider>
    );

    const passwordInput = screen.getByPlaceholderText(/At least 8 characters/i);
    const confirmPasswordInput = screen.getByPlaceholderText(/Re-enter password/i);
    const submitBtn = screen.getByRole('button', { name: /create account/i });

    fireEvent.change(passwordInput, { target: { value: 'Short1!' } });
    fireEvent.change(confirmPasswordInput, { target: { value: 'Short1!' } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    });
  });
});
