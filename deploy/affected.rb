# frozen_string_literal: true

require 'yaml'
require 'open3'

module Affected
  APPS = { 'api' => 'apps/mock-api', 'accounts' => 'apps/mfe-accounts',
           'movements' => 'apps/mfe-movements', 'shell' => 'apps/shell' }.freeze

  # Follow pnpm v9 snapshot keys, including peer suffixes and local workspace links.
  def self.inputs(lock, app)
    seen = {}
    pending = [app]
    until pending.empty?
      key = pending.pop
      next if seen.key?(key)
      entry = lock['importers'][key] || lock.fetch('snapshots').fetch(key)
      seen[key] = [entry, lock.fetch('packages')[key.split('(').first]]
      %w[dependencies devDependencies optionalDependencies].each do |kind|
        entry.fetch(kind, {}).each do |name, ref|
          version = ref.is_a?(Hash) ? ref.fetch('version') : ref
          if version.start_with?('link:')
            pending << File.expand_path(version.delete_prefix('link:'), "/#{key}").delete_prefix('/')
          else
            pending << "#{name}@#{version}"
          end
        end
      end
    end
    seen
  end

  def self.targets(paths, previous, current)
    paths = paths.reject { |p| p.match?(%r{\.md$|/(test|tests|__tests__|e2e)/|\.(spec|test)\.|/(playwright|vitest)\.config\.}) }
    APPS.filter_map do |name, dir|
      # An empty workspace placeholder has no deployable application yet.
      next unless current['importers'].key?(dir)
      next unless yield(dir)
      graph = inputs(current, dir)
      roots = graph.keys.select { |k| current['importers'].key?(k) }
      script = name == 'api' ? 'deploy/api.sh' : 'deploy/frontend.sh'
      changed = paths.any? do |p|
        p == script || %w[.nvmrc pnpm-workspace.yaml tsconfig.base.json .npmrc].include?(p) ||
          roots.any? { |root| p.start_with?("#{root}/") }
      end
      if paths.include?('pnpm-lock.yaml')
        changed ||= !previous['importers'].key?(dir) || inputs(previous, dir) != graph ||
                    previous['settings'] != current['settings']
      end
      name if changed
    end
  end

  def self.git(*args)
    output, status = Open3.capture2('git', *args)
    raise 'Could not read deployment baseline' unless status.success?
    output
  end
end

if $PROGRAM_NAME == __FILE__
  base = ARGV.fetch(0)
  paths = Affected.git('diff', '--no-renames', '--name-only', '-z', base, 'HEAD').split("\0")
  current = YAML.safe_load_file('pnpm-lock.yaml')
  previous = YAML.safe_load(Affected.git('show', "#{base}:pnpm-lock.yaml"))
  targets = Affected.targets(paths, previous, current) do |dir|
    File.file?("#{dir}/#{dir == 'apps/mock-api' ? 'src/production.ts' : 'index.html'}")
  end
  puts targets.join(' ')
end
