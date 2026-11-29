module.exports = {
  apps: [
    {
      name: 'microland-nexus',
      script: 'npm',
      args: 'run start',
      instances: 'max',
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      max_memory_restart: '512M',
      error_file: '/var/log/pm2/microland-nexus-error.log',
      out_file: '/var/log/pm2/microland-nexus-out.log',
      merge_logs: true,
    },
  ],
};
