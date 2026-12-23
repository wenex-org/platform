module.exports = {
  apps: [
    {
      name: 'essential',
      script: 'dist/apps/services/essential/main.js',
      instances: 5,
      exec_mode: 'cluster',
      // The same V8 ceiling `scripts/start.js` gives the container, and for the same reason: with no
      // flag V8 sizes old-space from the host's RAM and simply collects late, so an instance sits on
      // gigabytes it does not need (measured: 2 916 MB on the instance taking direct load, against
      // ~270 MB on its four idle siblings). Capping it also turns a real leak into a fast, legible
      // death instead of hours of bloat — keep it under the box's per-instance share.
      node_args: '--max-old-space-size=2048',
      // An instance opens its port only once the others can route to it, after a Kafka group join that took up to 28 s here.
      // `pm2 reload` retires the old one after `listen_timeout` whether or not the new one listens; its default is 3 s.
      listen_timeout: 90_000,
      // On its way out an instance aborts and unregisters the sagas it holds, waiting up to 15 s for a busy one; the default
      // kills it after 1.6 s.
      kill_timeout: 20_000,
      env: { SERVICE_NAME: 'essential' },
    },
  ],
};
