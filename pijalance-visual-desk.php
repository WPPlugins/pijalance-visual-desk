<?php
/**
 * Plugin Name: PIJAlance Visual Desk
 * Description: Create newsroom graphics and story videos from the WordPress dashboard.
 * Version: 1.4.6
 * Requires at least: 6.2
 * Requires PHP: 7.4
 * Author: PIJAlance Magazine
 * Author URI: https://pijalance.com/
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/old-licenses/gpl-2.0.html
 * Text Domain: pijalance-visual-desk
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

require_once __DIR__ . '/stories.php';

function pijalance_studio_render_admin_page() {
    if ( ! current_user_can( 'upload_files' ) ) {
        wp_die( esc_html__( 'You do not have permission to use PIJAlance Visual Desk.', 'pijalance-visual-desk' ) );
    }

    $editor_url = plugins_url( 'studio/editor.html', __FILE__ ) . '?ver=1.4.6#' . http_build_query( array(
        'wpAjax' => admin_url( 'admin-ajax.php' ),
        'wpNonce' => wp_create_nonce( 'pijalance_studio_stories' ),
    ), '', '&', PHP_QUERY_RFC3986 );
    $guide_url = plugins_url( 'studio/guide.html', __FILE__ );
    ?>
    <div class="wrap">
        <h1><?php esc_html_e( 'PIJAlance Visual Desk', 'pijalance-visual-desk' ); ?></h1>
        <p>
            <a href="<?php echo esc_url( $editor_url ); ?>" target="_blank" rel="noopener"><?php esc_html_e( 'Open full-screen editor', 'pijalance-visual-desk' ); ?></a>
            ·
            <a href="<?php echo esc_url( $guide_url ); ?>" target="_blank" rel="noopener"><?php esc_html_e( 'Read the editor guide', 'pijalance-visual-desk' ); ?></a>
        </p>
        <iframe src="<?php echo esc_url( $editor_url ); ?>"
            title="<?php esc_attr_e( 'PIJAlance Visual Desk editor', 'pijalance-visual-desk' ); ?>"
            style="width:100%;height:calc(100vh - 145px);min-height:560px;border:0"></iframe>
    </div>
    <?php
}

function pijalance_studio_add_admin_menu() {
    add_menu_page(
        __( 'PIJAlance Visual Desk', 'pijalance-visual-desk' ),
        __( 'Visual Desk', 'pijalance-visual-desk' ),
        'upload_files',
        'pijalance-visual-desk',
        'pijalance_studio_render_admin_page',
        'dashicons-format-gallery',
        12
    );

    // Keep the original Media link and existing bookmarks working.
    add_media_page(
        __( 'PIJAlance Visual Desk', 'pijalance-visual-desk' ),
        __( 'PIJAlance Visual Desk', 'pijalance-visual-desk' ),
        'upload_files',
        'pijalance-visual-desk',
        'pijalance_studio_render_admin_page'
    );
}
add_action( 'admin_menu', 'pijalance_studio_add_admin_menu' );

function pijalance_studio_admin_link() {
    return sprintf(
        '<a href="%s">%s</a>',
        esc_url( admin_url( 'admin.php?page=pijalance-visual-desk' ) ),
        esc_html__( 'Open Visual Desk', 'pijalance-visual-desk' )
    );
}

function pijalance_studio_plugin_links( $links ) {
    if ( current_user_can( 'upload_files' ) ) {
        array_unshift( $links, pijalance_studio_admin_link() );
    }
    return $links;
}
add_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), 'pijalance_studio_plugin_links' );

function pijalance_studio_dashboard_content() {
    echo '<p>' . esc_html__( 'Turn a published story into a graphic, carousel or captioned video.', 'pijalance-visual-desk' ) . '</p>';
    echo wp_kses_post( pijalance_studio_admin_link() );
}

function pijalance_studio_dashboard_widget() {
    if ( current_user_can( 'upload_files' ) ) {
        wp_add_dashboard_widget(
            'pijalance_visual_desk',
            __( 'PIJAlance Visual Desk', 'pijalance-visual-desk' ),
            'pijalance_studio_dashboard_content'
        );
    }
}
add_action( 'wp_dashboard_setup', 'pijalance_studio_dashboard_widget' );
