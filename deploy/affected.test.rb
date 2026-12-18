# frozen_string_literal: true

require_relative 'affected'

lock = YAML.safe_load_file('pnpm-lock.yaml')
importers = lock.fetch('importers')
importers['apps/mfe-movements'] = { 'dependencies' => {
  '@bank/http-client' => { 'version' => 'link:../../packages/http-client' }
} }
importers['apps/shell'] = { 'devDependencies' => {
  '@bank/shell-contract' => { 'version' => 'link:../../packages/shell-contract' }
} }
importers['packages/shell-contract'] = {}
cases = {
  %w[README.md apps/shell/test/nav.ts apps/mfe-accounts/src/x.test.ts specs/010/spec.md] => [],
  %w[apps/mock-api/src/server.ts] => %w[api],
  %w[apps/mfe-movements/src/detail.vue] => %w[movements],
  %w[apps/mfe-accounts/src/page.tsx apps/shell/public/remotes.json] => %w[accounts shell],
  %w[packages/http-client/src/index.ts] => %w[accounts movements],
  %w[packages/shell-contract/src/index.ts] => %w[shell],
  %w[deploy/api.sh deploy/frontend.sh] => %w[api accounts movements shell],
  %w[deploy/frontend.sh] => %w[accounts movements shell],
  %w[pnpm-lock.yaml] => []
}
cases.each do |paths, expected|
  actual = Affected.targets(paths, lock, lock) { true }
  raise "#{paths} returned #{actual}" unless actual == expected
end
previous = YAML.safe_load_file('pnpm-lock.yaml')
previous['importers'] = importers
key = Affected.inputs(lock, 'apps/mfe-accounts').keys.find { |k| k.start_with?('react@') }
previous['snapshots'].fetch(key)['changed'] = true
raise 'lockfile scope' unless Affected.targets(['pnpm-lock.yaml'], previous, lock) { true } == ['accounts']
raise 'placeholder' unless Affected.targets(['deploy/frontend.sh'], lock, lock) { |dir| dir == 'apps/mfe-accounts' } == ['accounts']
puts 'Deployment selection passed'
