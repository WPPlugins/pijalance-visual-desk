<?php
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

// Use the active site's settings, including block theme and classic editor palettes.
function pijalance_studio_site_brand() {
    $logos = array();
    $logo = absint( get_theme_mod( 'custom_logo' ) );
    if ( $logo ) {
        $logos[] = wp_get_attachment_image_url( $logo, 'large' );
    }
    $logos[] = get_site_icon_url( 512 );
    $palette = wp_get_global_settings( array( 'color', 'palette' ) );
    $classic = get_theme_support( 'editor-color-palette' );
    $colors = array();
    foreach ( array( $palette['custom'] ?? array(), $palette['theme'] ?? array(), $classic[0] ?? array() ) as $group ) {
        foreach ( (array) $group as $item ) {
            if ( ! is_array( $item ) || ! is_string( $item['color'] ?? null ) ) {
                continue;
            }
            $color = sanitize_hex_color( $item['color'] ?? '' );
            if ( $color ) {
                $colors[] = array( 'slug' => sanitize_key( $item['slug'] ?? '' ), 'color' => $color );
            }
        }
    }
    foreach ( array( 'primary_color', 'accent_color', 'secondary_color', 'brand_color' ) as $key ) {
        $value = get_theme_mod( $key );
        if ( is_string( $value ) && sanitize_hex_color( $value ) ) {
            array_unshift( $colors, array( 'slug' => str_replace( '_color', '', $key ), 'color' => $value ) );
        }
    }
    return array(
        'logos' => array_values( array_unique( array_filter( $logos ) ) ),
        'colors' => $colors,
    );
}

function pijalance_studio_story_images( $post ) {
    $images = array();
    $add = static function ( $url ) use ( &$images ) {
        if ( ! is_string( $url ) || ! preg_match( '#^https?://#i', $url ) ) {
            return;
        }
        $url = esc_url_raw( $url );
        // A featured image is often embedded again at a different WordPress size.
        $key = preg_replace( '/-\d+x\d+(?=\.[a-z]+(?:\?|$))/i', '', $url );
        if ( $url && ! isset( $images[ $key ] ) ) {
            $images[ $key ] = $url;
        }
    };
    $add( get_the_post_thumbnail_url( $post, 'large' ) );
    if ( class_exists( 'WP_HTML_Tag_Processor' ) ) {
        $tags = new WP_HTML_Tag_Processor( $post->post_content );
        while ( count( $images ) < 8 && $tags->next_tag( 'IMG' ) ) {
            $url = false;
            foreach ( array( 'data-src', 'data-lazy-src', 'src' ) as $attribute ) {
                if ( $url ) {
                    break;
                }
                $src = $tags->get_attribute( $attribute );
                if ( is_string( $src ) && '' !== trim( $src ) && ! preg_match( '/^(data|blob):/i', $src ) ) {
                    $url = WP_Http::make_absolute_url( $src, get_permalink( $post ) );
                }
            }
            $add( $url );
        }
    }
    return array_values( $images );
}

function pijalance_studio_published_story( $post ) {
    $terms = get_the_category( $post->ID );
    return array(
        'headline'    => wp_specialchars_decode( get_the_title( $post ), ENT_QUOTES ),
        'description' => wp_strip_all_tags( $post->post_excerpt ),
        'body'        => substr( wp_strip_all_tags( preg_replace( '#</(?:p|h[2-6]|li)>#i', "$0\n", strip_shortcodes( $post->post_content ) ) ), 0, 15000 ),
        'category'    => $terms ? $terms[0]->name : '',
        'url'         => get_permalink( $post ),
        'images'      => pijalance_studio_story_images( $post ),
    );
}

function pijalance_studio_safe_logo( $value ) {
    return is_string( $value ) && strlen( $value ) < 1500000 &&
        preg_match( '#^data:image/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$#D', $value ) ? $value : '';
}

function pijalance_studio_featured_data( $post_id ) {
    $attachment = get_post_thumbnail_id( $post_id );
    $file = $attachment ? get_attached_file( $attachment ) : false;
    if ( ! $file || ! is_file( $file ) || ! is_readable( $file ) ) {
        return '';
    }
    $meta = wp_get_attachment_metadata( $attachment );
    $medium = $meta['sizes']['medium_large']['file'] ?? '';
    $candidate = $medium ? dirname( $file ) . '/' . wp_basename( $medium ) : $file;
    if ( ! is_file( $candidate ) || filesize( $candidate ) > 1500000 ) {
        return '';
    }
    $type = wp_get_image_mime( $candidate );
    if ( ! in_array( $type, array( 'image/jpeg', 'image/png', 'image/webp' ), true ) ) {
        return '';
    }
    $bytes = file_get_contents( $candidate );
    return false === $bytes ? '' : 'data:' . $type . ';base64,' . base64_encode( $bytes );
}

function pijalance_studio_cover_svg( $post, $profile ) {
    $formats = array( '4:5' => array( 1080, 1350 ), '9:16' => array( 1080, 1920 ), '1:1' => array( 1080, 1080 ), '16:9' => array( 1920, 1080 ) );
    list( $w, $h ) = $formats[ $profile['format'] ] ?? $formats['4:5'];
    $layout = $profile['layout'] ?? 'bold';
    $light = in_array( $layout, array( 'brief', 'light' ), true );
    $ink = sanitize_hex_color( $profile['ink'] ?? '' ) ?: '#141216';
    $accent = sanitize_hex_color( $profile['accent'] ?? '' ) ?: '#ba1230';
    $foreground = $light ? $ink : '#ffffff';
    $background = $light ? '#ffffff' : $ink;
    $picture = pijalance_studio_featured_data( $post->ID );
    $logo = $light ? ( $profile['darkLogo'] ?: $profile['logo'] ) : $profile['logo'];
    $x = round( $w * .075 );
    $split = $picture && in_array( $layout, array( 'feature', 'editorial' ), true );
    $image_y = round( $h * .16 );
    $image_h = $split ? round( $h * .65 ) : round( $h * .37 );
    $image_x = $split ? round( $w * .56 ) : $x;
    $image_w = $split ? round( $w * .39 ) : $w - 2 * $x;
    $headline_y = round( $h * ( $picture && ! $split ? .65 : .39 ) );
    $text_w = round( $w * ( $split ? .44 : .85 ) );
    $size = (int) min( $w * .072, $h * .083 );
    $font = in_array( $layout, array( 'magazine', 'editorial', 'feature' ), true ) ? 'Georgia,serif' : 'system-ui,sans-serif';
    $title = trim( wp_specialchars_decode( get_the_title( $post ), ENT_QUOTES ) ) ?: 'Untitled story';
    $limit = max( 14, (int) floor( $text_w / ( $size * .61 ) ) );
    $lines = array();
    $line = '';
    $length = static function ( $value ) { return function_exists( 'mb_strlen' ) ? mb_strlen( $value ) : strlen( $value ); };
    foreach ( preg_split( '/\s+/u', $title ) ?: array( $title ) as $word ) {
        $joined = $line ? $line . ' ' . $word : $word;
        if ( $line && $length( $joined ) > $limit ) {
            $lines[] = $line;
            $line = $word;
        } else {
            $line = $joined;
        }
    }
    if ( $line ) {
        $lines[] = $line;
    }
    $line_height = round( $size * 1.12 );
    $max_lines = max( 1, (int) floor( ( $h * .89 - $headline_y ) / $line_height ) + 1 );
    if ( count( $lines ) > $max_lines ) {
        $lines = array_slice( $lines, 0, $max_lines );
        $lines[ $max_lines - 1 ] .= '…';
    }
    $terms = get_the_category( $post->ID );
    $section = $terms ? strtoupper( $terms[0]->name ) : 'NEWS';
    $logo_w = round( $w * .25 );
    $logo_x = 'right' === $profile['logoPosition'] ? $w - $x - $logo_w :
        ( 'center' === $profile['logoPosition'] ? round( ( $w - $logo_w ) / 2 ) : $x );
    $image = $picture ? '<image href="' . esc_attr( $picture ) . '" x="' . $image_x . '" y="' . $image_y . '" width="' . $image_w . '" height="' . $image_h . '" preserveAspectRatio="xMidYMid slice" />' : '';
    $image .= $logo ? '<image href="' . esc_attr( $logo ) . '" x="' . $logo_x . '" y="' . round( $h * .032 ) . '" width="' . $logo_w . '" height="' . round( $h * .10 ) . '" preserveAspectRatio="xMinYMid meet" />' : '';
    $svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' . $w . '" height="' . $h . '" viewBox="0 0 ' . $w . ' ' . $h . '"><title>' . esc_xml( $title ) . '</title>';
    $svg .= '<rect width="100%" height="100%" fill="' . $background . '"/>' . $image;
    $svg .= '<rect x="' . $x . '" y="' . round( $headline_y - $size * 1.78 ) . '" width="' . round( $w * .10 ) . '" height="' . max( 4, round( $h * .005 ) ) . '" fill="' . $accent . '"/>';
    $svg .= '<text x="' . $x . '" y="' . round( $headline_y - $size * 1.2 ) . '" fill="' . $foreground . '" font-family="system-ui,sans-serif" font-size="' . round( $size * .39 ) . '" font-weight="750">' . esc_xml( $section ) . '</text>';
    foreach ( $lines as $i => $text ) {
        $fitted = min( $size, floor( $text_w / max( 1, $length( $text ) * .63 ) ) );
        $svg .= '<text x="' . $x . '" y="' . ( $headline_y + $i * $line_height ) . '" fill="' . $foreground . '" font-family="' . $font . '" font-size="' . $fitted . '" font-weight="800">' . esc_xml( $text ) . '</text>';
    }
    if ( $picture && ! empty( $profile['credit'] ) ) {
        $svg .= '<text x="' . $image_x . '" y="' . ( $image_y + $image_h + round( $h * .022 ) ) . '" fill="' . $foreground . '" font-family="system-ui,sans-serif" font-size="' . round( $size * .28 ) . '">' . esc_xml( 'CREDIT · ' . $profile['credit'] ) . '</text>';
    }
    $svg .= '<text x="' . $x . '" y="' . round( $h * .955 ) . '" fill="' . $foreground . '" font-family="system-ui,sans-serif" font-size="' . round( $size * .37 ) . '">' . esc_xml( $profile['domain'] ?: $profile['name'] ) . '</text></svg>';
    return $svg;
}

function pijalance_studio_generate_cover( $post_id, $post, $update, $before ) {
    if ( 'post' !== $post->post_type || 'publish' !== $post->post_status ||
        ( $before && 'publish' === $before->post_status ) || '' !== $post->post_password ||
        get_post_meta( $post_id, '_pijalance_studio_cover_svg', true ) ) {
        return;
    }
    $profile = get_option( 'pijalance_studio_automatic_template' );
    if ( is_array( $profile ) ) {
        add_post_meta( $post_id, '_pijalance_studio_cover_svg', wp_slash( pijalance_studio_cover_svg( $post, $profile ) ), true );
    }
}
add_action( 'wp_after_insert_post', 'pijalance_studio_generate_cover', 20, 4 );

function pijalance_studio_stories_ajax() {
    check_ajax_referer( 'pijalance_studio_stories' );
    if ( ! current_user_can( 'upload_files' ) ) {
        wp_send_json_error( array( 'message' => 'You cannot access this newsroom.' ), 403 );
    }
    $operation = sanitize_key( wp_unslash( $_POST['operation'] ?? '' ) );
    $profile = get_option( 'pijalance_studio_automatic_template' );
    if ( 'list' === $operation ) {
        $query = new WP_Query( array(
            'post_type' => 'post', 'post_status' => 'publish', 'posts_per_page' => 5,
            'orderby' => array( 'date' => 'DESC', 'ID' => 'DESC' ),
            's' => sanitize_text_field( wp_unslash( $_POST['search'] ?? '' ) ),
            'paged' => max( 1, absint( $_POST['page'] ?? 1 ) ), 'has_password' => false, 'ignore_sticky_posts' => true,
        ) );
        $posts = array();
        foreach ( $query->posts as $post ) {
            $posts[] = array(
                'id'        => $post->ID,
                'title'     => html_entity_decode( wp_strip_all_tags( get_the_title( $post ) ), ENT_QUOTES, 'UTF-8' ),
                'date'      => get_the_date( '', $post ),
                'thumbnail' => get_the_post_thumbnail_url( $post, 'thumbnail' ),
            );
        }
        wp_send_json_success( array(
            'brand' => pijalance_studio_site_brand(),
            'site' => wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES ),
            'domain' => wp_parse_url( home_url(), PHP_URL_HOST ),
            'posts' => $posts, 'pages' => (int) $query->max_num_pages,
            'canConfigure' => current_user_can( 'manage_options' ), 'activeTemplate' => $profile['templateName'] ?? '' ) );
    }
    if ( 'configure' === $operation ) {
        if ( ! current_user_can( 'manage_options' ) ) {
            wp_send_json_error( array( 'message' => 'Only site administrators can configure automatic covers.' ), 403 );
        }
        $raw = wp_unslash( $_POST['profile'] ?? '' );
        if ( ! is_string( $raw ) || strlen( $raw ) > 20000000 ) {
            wp_send_json_error( array( 'message' => 'The template is too large.' ), 400 );
        }
        if ( '' === $raw ) {
            delete_option( 'pijalance_studio_automatic_template' );
            wp_send_json_success();
        }
        $input = json_decode( $raw, true );
        if ( ! is_array( $input ) ) {
            wp_send_json_error( array( 'message' => 'The template could not be read.' ), 400 );
        }
        $clean = array();
        foreach ( array( 'name', 'domain', 'credit', 'format', 'layout', 'ink', 'accent', 'logoPosition' ) as $key ) {
            $clean[ $key ] = substr( sanitize_text_field( $input[ $key ] ?? '' ), 0, 120 );
        }
        foreach ( array( 'logo', 'darkLogo' ) as $key ) {
            $clean[ $key ] = pijalance_studio_safe_logo( $input[ $key ] ?? '' );
        }
        $clean['templateName'] = substr( sanitize_text_field( wp_unslash( $_POST['name'] ?? '' ) ), 0, 70 ) ?: 'Newsroom cover';
        update_option( 'pijalance_studio_automatic_template', $clean, false );
        wp_send_json_success();
    }
    $id = absint( $_POST['id'] ?? 0 );
    if ( ! $id && ! empty( $_POST['url'] ) ) {
        $id = url_to_postid( esc_url_raw( wp_unslash( $_POST['url'] ) ) );
    }
    $post = $id ? get_post( $id ) : null;
    if ( ! $post || 'post' !== $post->post_type || 'publish' !== $post->post_status || '' !== $post->post_password ) {
        wp_send_json_error( array( 'message' => 'Choose a published story from this WordPress site. For other publishers, use the web editor.' ), 404 );
    }
    if ( 'story' === $operation ) {
        wp_send_json_success( pijalance_studio_published_story( $post ) );
    }
    if ( 'cover' === $operation ) {
        $svg = get_post_meta( $id, '_pijalance_studio_cover_svg', true );
        if ( ! $svg ) {
            wp_send_json_error( array( 'message' => 'This story has no automatic cover. Load it to make one manually.' ), 404 );
        }
        wp_send_json_success( array( 'svg' => $svg, 'filename' => ( $post->post_name ?: 'story' ) . '-cover.svg' ) );
    }
    wp_send_json_error( array( 'message' => 'Unknown story action.' ), 400 );
}
add_action( 'wp_ajax_pijalance_studio_stories', 'pijalance_studio_stories_ajax' );
