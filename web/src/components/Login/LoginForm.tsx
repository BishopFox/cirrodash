import React, { useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { ConnectionConfig } from '../../types/index';
import {
  TextInput,
  FilledButton,
  Banner
} from '@neo4j-ndl/react';
import './LoginForm.css';

interface SchemeOption {
  value: ConnectionConfig['scheme'];
  label: string;
  description: string;
}

export const LoginForm: React.FC = () => {
  const { connect, isConnecting, error } = useAuthStore();
  const [formData, setFormData] = useState<ConnectionConfig>({
    username: 'neo4j',
    password: '',
    server: 'localhost',
    port: 7687,
    scheme: 'neo4j'
  });
  const [rememberMe, setRememberMe] = useState(false);

  const schemeOptions: SchemeOption[] = [
    { value: 'neo4j', label: 'Neo4j', description: 'Standard Neo4j protocol' },
    { value: 'neo4j+s', label: 'Neo4j+S', description: 'Neo4j with SSL encryption' },
    { value: 'bolt', label: 'Bolt', description: 'Direct Bolt protocol' },
    { value: 'bolt+s', label: 'Bolt+S', description: 'Bolt with SSL encryption' }
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await connect(formData, rememberMe);
    } catch (err) {
      // Error is handled by the store
    }
  };

  const handleChange = (field: keyof ConnectionConfig, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="flex justify-center items-center h-screen p-4 overflow-auto" style={{ backgroundColor: 'var(--theme-background-light)' }}>
      <div className="login-form border rounded-lg p-6 w-full max-w-md shadow-lg max-h-full overflow-auto" style={{ backgroundColor: 'var(--theme-background)', borderColor: 'var(--theme-border)' }}>
        <div className="text-center mb-4 relative">
          <div className="absolute top-0 right-0">
          </div>
          <div className="flex flex-col items-center">
            <img src="/logo.png" alt="CirroDash" className="mb-1 h-24 w-48 object-scale-down" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 justify-center items-center">
          {error && (
            <Banner variant="danger" isCloseable={false}>
              <Banner.Description>{error}</Banner.Description>
            </Banner>
          )}

          <div className="flex flex-col gap-2">
            <label htmlFor="scheme" className="font-medium text-sm" style={{ color: 'var(--theme-text)' }}>Scheme</label>
            <div className="relative">
              <select
                id="scheme"
                value={formData.scheme}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => handleChange('scheme', e.target.value as ConnectionConfig['scheme'])}
                className="w-45 border border-gray-300 rounded-lg bg-white text-gray-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 appearance-none cursor-pointer"
                style={{
                  backgroundColor: 'var(--theme-background)',
                  border: '4px solid var(--theme-border)',
                  color: 'var(--theme-text)'
                }}
              >
                {schemeOptions.map((option) => (
                  <option key={option.value} value={option.value} title={option.description}>
                    {option.label}
                  </option>
                ))}
              </select>
              <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <TextInput
              label="Server"
              value={formData.server}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleChange('server', e.target.value)}
              placeholder="localhost"
              className="w-full"
              htmlAttributes={{ id: "server", required: true }}
              style={{ border: 'none' }}
            />
          </div>

          <div className="flex flex-col gap-2">
            <TextInput
              label="Port"
              value={formData.port.toString()}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleChange('port', parseInt(e.target.value) || 7687)}
              placeholder="7687"
              className="w-full"
              htmlAttributes={{ id: "port", type: "number", required: true }}
              style={{ border: 'none' }}
            />
          </div>

          <div className="flex flex-col gap-2">
            <TextInput
              label="Username"
              value={formData.username}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleChange('username', e.target.value)}
              placeholder="neo4j"
              className="w-full"
              htmlAttributes={{ id: "username", required: true }}
              style={{ border: 'none' }}
            />
          </div>

          <div className="flex flex-col gap-2">
            <TextInput
              label="Password"
              value={formData.password}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleChange('password', e.target.value)}
              placeholder="Enter password"
              className="w-full"
              htmlAttributes={{ id: "password", type: "password", required: true }}
              style={{ border: 'none' }}
            />
          </div>

          <div className="flex items-center gap-2 mt-2 mb-2">
            <input
              type="checkbox"
              id="rememberMe"
              checked={rememberMe}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRememberMe(e.target.checked)}
              className="w-4 h-4 cursor-pointer"
              style={{ accentColor: 'var(--theme-primary, #0066cc)' }}
            />
            <label htmlFor="rememberMe" className="text-sm cursor-pointer" style={{ color: 'var(--theme-text)' }}>
              Remember me for this session
            </label>
          </div>

          <div className="flex justify-center mt-3">
            <FilledButton
              type="submit"
              size="large"
              isLoading={isConnecting}
              className="w-full p-10"
            >
              {isConnecting ? 'Connecting...' : 'Connect'}
            </FilledButton>
          </div>

        </form>
      </div>
    </div>
  );
};