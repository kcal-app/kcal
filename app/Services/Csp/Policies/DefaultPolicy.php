<?php

namespace App\Services\Csp\Policies;

use Illuminate\Support\Facades\Vite;
use Spatie\Csp\Directive;
use Spatie\Csp\Keyword;
use Spatie\Csp\Policy;
use Spatie\Csp\Preset;
use Spatie\Csp\Scheme;

/**
 * Default CSP policy configuration for the application.
 *
 * @see \Spatie\Csp\Policies\Basic
 */
class DefaultPolicy implements Preset
{
    public function configure(Policy $policy): void
    {
        $policy
            ->add(Directive::BASE, Keyword::SELF)
            ->add(Directive::CONNECT, Keyword::SELF)
            ->add(Directive::DEFAULT, Keyword::SELF)
            ->add(Directive::FORM_ACTION, Keyword::SELF)
            ->add(Directive::IMG, [Keyword::SELF, Keyword::UNSAFE_INLINE, Scheme::DATA])
            ->add(Directive::MEDIA, Keyword::SELF)
            ->add(Directive::OBJECT, Keyword::NONE)
            ->add(Directive::SCRIPT, [Keyword::SELF, Keyword::UNSAFE_EVAL, Keyword::UNSAFE_INLINE])
            ->add(Directive::STYLE, [Keyword::SELF, Keyword::UNSAFE_INLINE])
            ->add(Directive::FRAME, Keyword::NONE);

        if (app()->environment('local') && Vite::isRunningHot()) {
            $viteUrl = trim(file_get_contents(Vite::hotFile()));

            $policy
                ->add([Directive::CONNECT, Directive::SCRIPT, Directive::STYLE], $viteUrl)
                ->add(Directive::CONNECT, preg_replace('/^http/', 'ws', $viteUrl))
                ->add(Directive::WORKER, [Keyword::SELF, Scheme::BLOB]);
        }
    }
}
