import { screen } from '@testing-library/react';
import { setToken } from '@/auth/token';
import { renderApp } from '@/test/renderWithProviders';

describe('navigation and role guards', () => {
  it('shows core nav and hides admin/audit for an advocate', async () => {
    setToken('dev.advocate');
    renderApp('/');
    expect(await screen.findByRole('link', { name: 'Case search' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Audit' })).not.toBeInTheDocument();
  });

  it('shows Admin for admins and Audit for compliance only', async () => {
    setToken('dev.admin');
    const admin = renderApp('/');
    expect(await screen.findByRole('link', { name: 'Admin' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Audit' })).not.toBeInTheDocument();
    admin.unmount();

    setToken('dev.compliance');
    renderApp('/');
    expect(await screen.findByRole('link', { name: 'Audit' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  });

  it('blocks the admin route for non-admins', async () => {
    setToken('dev.advocate');
    renderApp('/admin');
    expect(await screen.findByText(/don't have access/i)).toBeInTheDocument();
  });

  it('shows a problem alert when /me fails', async () => {
    renderApp('/admin'); // no token -> 401 problem+json
    expect(await screen.findByRole('alert')).toHaveTextContent('Unauthorized');
  });
});
